# Connect the existing site to Google Sheets

The request goes from GitHub Pages to a Cloudflare Worker, then to Apps Script and the private spreadsheet. The browser shows the thank-you message only after a matching save receipt returns. Allow approximately 20 minutes for first-time account setup. Keep demo mode on throughout setup.

## 1. Check the existing workbook and field mapping

Open **TFA | Retirement Consultation Leads** in Google Sheets, then **Lead Submissions**. Your existing A1:Q1 already matches. Columns R–T are Assigned Advisor, Follow-Up Date and Notes. Staff can continue using them. Keep row 1 and the tab name intact. Share → General access should be Restricted. Do not publish the sheet to the web.

| Sheet column | Source |
|---|---|
| A Lead ID | Random UUID for the attempt, reused on retry |
| B Timestamp | Server-generated UTC ISO timestamp |
| C First Name / D Last Name | first / last |
| E Email / F Phone | email / phone, phone stored as text |
| G Office Location | Visitor's final office selection |
| H Service Interest | topic; cell note retains the retirement timeline |
| I Contact Method | method; cell note retains preferred contact time |
| J Contact Consent | Yes when the required checkbox is checked; note contains consent wording/version |
| K Source / L Medium | utm_source / utm_medium |
| M Campaign | utm_campaign; campaign_id in a cell note when supplied |
| N Ad Set | utm_term; adset_id in a cell note when supplied |
| O Advertisement | utm_content; ad_id in a cell note when supplied |
| P Placement | placement |
| Q Lead Status | New, assigned by Apps Script |

The original form lists Wilmington twice, Washington D.C. with punctuation, and a non-office fallback. Its former Python validation has different cities. The active form and Apps Script now accept Philadelphia, Pittsburgh, Washington DC and Wilmington. Existing questions are retained. The original JavaScript contains no Pixel loader or consent manager. The project includes a disabled conversion hook for an approved existing Pixel.

## 2. Deploy the Google Apps Script web application

1. In the private spreadsheet choose **Extensions → Apps Script**. If another script already exists, keep a copy and check for existing doPost/doGet/setup handlers before combining projects. In an empty project, replace the default Code.gs contents with the entire contents of apps-script/Code.gs from this folder. Save.
2. In the Apps Script editor, beside **Services**, click **+**. Select **Google Sheets API**, version **v4**, identifier **Sheets**, and click **Add**. If the script uses a standard Google Cloud project, enable the Google Sheets API in that project's APIs & Services as well.
3. Generate a new random 32-byte secret in a password manager or locally with `openssl rand -hex 32`. Store it privately. In **Project Settings → Script properties**, add RELAY_SECRET with that value and MODE with the value demo. Click **Save script properties**.
4. In the editor select **setup** in the function menu, click **Run**, then authorize the TFA-controlled account to access the workbook. Setup checks the header order, freezes row 1, and stores SHEET_ID in script properties. It does not remove existing rows. If a header mismatch is reported, compare A1:Q1 to the table above before proceeding.
5. Choose **Deploy → New deployment → Select type (gear) → Web app**. Description: TFA consultation demo. **Execute as: Me** (the authorized workbook owner/deployer). **Who has access: Anyone** (anonymous access is required for the relay). Click **Deploy** and copy the web app URL ending in **/exec**. The endpoint accepts only authenticated relay writes; doGet returns no records. Do not change spreadsheet sharing to Anyone. If Workspace policy disables anonymous web apps, see the alternative below.
6. For subsequent script changes use **Deploy → Manage deployments → Edit → Version → New version → Deploy** to keep the same /exec URL. Never configure /dev.

## 3. Connect the relay and GitHub Pages

Use a TFA-controlled Cloudflare Workers account and a current Node.js LTS installation. Download or clone the integration branch and open a terminal in **_integration/relay**. Run each command separately.

```sh
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put APPS_SCRIPT_URL
npx wrangler@4 secret put RELAY_SECRET
```

At the first secret prompt paste the complete Google /exec URL. At the second paste the same random secret saved in Apps Script. These commands prompt privately. Wrangler prints the Worker's HTTPS address after deployment. Use that address plus **/consultation** as the **endpoint** in the site's config.js, for example:

```js
endpoint: "https://tfa-consultation-intake.YOUR-SUBDOMAIN.workers.dev/consultation",
```

The Worker configuration already allows https://brycejgooden.github.io as the exact origin and limits requests per IP. If using a custom domain later, set FORM_ORIGIN to the new origin (scheme and hostname only) and redeploy. CORS checks alone cannot authenticate a visitor. Set a distinct rate-limit namespace if 1001 is in use in your account. If Wrangler asks for a workers.dev subdomain, choose one for the TFA account. Never paste either secret into config.js.

In GitHub, switch to the integration branch, edit **config.js**, set that endpoint and **Commit changes** to the branch. Merge the integration pull request into **main** after review. Under **Settings → Pages → Build and deployment**, keep the repository's publishing configuration; for a branch deployment select **Deploy from a branch → main → /(root)**. Check the Pages deployment in **Actions** before testing. No build or new public pages are needed. Local testing on another origin requires a separate demo relay configured to that origin.

## 4. Test with fictional information

1. Open the example ad URL in the repository README. Confirm Pittsburgh is selected. Change it to Wilmington. The older ?office=philadelphia links still work. Unknown cities leave the choice blank.
2. Use exactly **Taylor Sample**, **taylor@example.com**, **202-555-0141**. Choose a service, timeline and contact preference. The consent checkbox is required. Submit once. The button should show Submitting… until the receipt arrives.
3. Inspect the private sheet. Verify exactly one new row, a UUID in A, a UTC timestamp in B, Wilmington in G, campaign attribution in K–P and New in Q. Hover over H and I for the extra answers. R–T should be empty for the new lead.
4. In browser developer tools → Network, inspect the /consultation POST. It should have a readable JSON receipt with saved=true and matching requestId and leadId. Repeat the **same fictional POST with the same ID and same body** via Replay XHR or Copy as fetch in the same page's console. Expect created=false and no second row. Changing details under the same already-saved ID returns HTTP 409. Starting a fresh intentional submission uses a new ID; independent submissions by the same person are allowed.
5. Test an unapproved office, filled honeypot or missing consent by editing a fictional request. Expect HTTP 400 and no added row. Set utm_content to %3D1%2B1 in a fresh ad URL. The cell should display the literal =1+1, never a calculated 2. Protect exported CSVs separately before opening untrusted values in Excel.
6. On a test deployment, temporarily set the relay secret to a different value. Submit fictional details. Expect an error, a retryable form, no success message and no conversion. Restore the secret. Test a narrow phone viewport and keyboard navigation before launch.

If submission fails, 400 indicates rejected fields or a mode mismatch, 429 is the rate limit, and 502/503 may indicate a secret, deployment, quota, schema or API-service issue. Check Apps Script Executions and Worker configuration without logging request bodies. A timeout can occur after Google saved a row. Retry the same details in the same tab. Refresh retains only the pending UUID and attribution, never the contact fields.

## 5. Production and handoff

- Keep frontend mode, Worker MODE and Apps Script MODE set to demo until TFA approves. Demo mode enforces the fixed fictional contact details at both backend layers. Do not put personal information in ad parameters. Keep demo records in a test workbook or archive the known test rows before launch.
- Use company-owned accounts and least-privilege access. Review Workspace and Cloudflare agreements, access, privacy notice, approved consent language, data retention/deletion and incident monitoring. Limit script editors because editors can access script properties. Rotate the shared secret at both ends. Configure quota alerts and edge abuse controls appropriate to expected traffic. Rate limiting is per Cloudflare location and cannot stop distributed abuse or raw traffic consuming the publicly callable Apps Script quota.
- Keep the secret, deployment URL, sheet ID and raw submissions out of public commits and logs. The website has no lead lookup or list endpoint. Typed string cells prevent formulas from being created. An Apps Script project deployment must continue to reference the intended restricted workbook.
- Only after approval, set Apps Script MODE=live, update the Worker's MODE to live and redeploy it, then set frontend mode to live. Run the fictional test again before using ads. Assign a staff process for monitoring New leads. Saving a row does not schedule an appointment or alert an advisor.
- Meta is opt-in: use an approved Pixel installed through TFA's consent manager, disable automatic form/event collection and advanced matching in that configuration, verify account-specific event eligibility, set hasMarketingConsent to a synchronous affirmative check including the current visitor's permission, and set allowMetaLead=true only after approval. No Lead fires in demo, on invalid submissions, errors, denied consent, unknown receipts or duplicate acknowledgments. Only an empty event payload and opaque event ID are passed. If the first receipt is lost, a retry will not inflate conversions and the event may be undercounted. Never put contact information or form answers in URLs.
- For future ReferMe IQ use the Lead ID as the stable reconciliation key. Add a private post-save integration with documented authorization, routing, retries and transfer status only after the vendor supplies verified specifications.

## Why use a relay?

GitHub Pages serves static assets. Apps Script ContentService redirects its response through googleusercontent.com. A cross-origin JSON POST may require OPTIONS; ContentService does not offer a reliable custom preflight/response-header interface. A no-cors fetch can send data and still hide every detail of the response. The Worker handles OPTIONS, retrieves the response server-to-server, checks the receipt and returns readable JSON to the exact Pages origin. Never substitute a no-cors fetch.

If your organization disallows an anonymously callable Apps Script deployment, leave it restricted. An alternative architecture is for an approved HTTPS backend (for example Cloud Run) to write directly through the Google Sheets API using its service identity, with editor access to this workbook only, equivalent validation, durable transactional idempotency/outbox and receipt verification. That alternative requires separate deployment and testing.

References: [Apps Script web apps](https://developers.google.com/apps-script/guides/web), [ContentService redirects](https://developers.google.com/apps-script/guides/content), [Sheets appendCells](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/request#AppendCellsRequest), [Workers rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
