# Connect with TFA
This GitHub Pages project contains the existing branded retirement consultation form and its confirmation. Google Sheets intake starts in fictional-data mode. An empty endpoint intentionally prevents submission. The original standalone Python intake is retained for reference and is not part of the Sheets deployment.

**[Deployment, testing and production checklist](_integration/SETUP.md)**

- Public site files are index.html, form.js, config.js and assets/.
- [Google Apps Script](_integration/apps-script/Code.gs) validates submissions and appends to a private workbook.
- [HTTPS relay](_integration/relay/worker.mjs) handles browser CORS, rate limiting and confirmation.
- Example campaign URL: https://brycejgooden.github.io/connectwithtfa.github.io/?city=pittsburgh&utm_source=ig&utm_medium=paid_social&utm_campaign=retirement_b&utm_term=pittsburgh&utm_content=advisor_intro&placement=stories
