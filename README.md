# TFA Campaign B consultation form
## Publish on GitHub Pages
Create a separate repository, for example tfa-consultation. Extract the ZIP and upload index.html, form.js, config.js and the entire assets folder at the repository root. In Settings → Pages choose Deploy from a branch, main, /(root), then Save. No build is needed. Keep the _backend folder for separate private hosting. Open the URL GitHub shows. For a local preview, double-click index.html or use python3 -m http.server.
## City ads and attribution
Use your Pages URL with ?office=philadelphia, charlotte, charleston, nashville or washington-dc (one city per link). Visitors can change offices. The office choice routes the request internally once a team has established a follow-up process. It does not set Meta Ads' geographic targeting.
Example ad URL parameters (append to the landing-page address after ?):
office=philadelphia&utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}&placement={{placement}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}
Keep campaign names free of contact information. In live mode, attribution is sent only to the intake service.
## Receiving actual requests
The default preview sends nothing. The separate Python 3 intake example validates fields and writes submissions, timestamps, consent version and campaign parameters into SQLite. It requires an independently hosted HTTPS service and a private persistent disk. On the server set FORM_ORIGIN to the Pages origin (for example https://username.github.io, without the repository path), DATABASE_PATH to an absolute private database path outside the web root, and optionally PORT. Start python3 server.py in _backend. Use an HTTPS reverse proxy to forward POST and OPTIONS /consultation to the loopback service. After testing, set endpoint in config.js to that full HTTPS URL. Never upload a database, credentials or real submissions to GitHub.
For testing, submit a fictional request, verify one row in the private database, retry with the same request ID, and verify the count remains one. An unsuccessful save keeps the form open. Before sending ad traffic, TFA needs to approve wording, deploy rate limits and spam controls, configure encrypted storage and retention, and assign staff to follow up. The sample service stores leads only. Meta Pixel, Conversions API, GA4 and ReferMe IQ are disconnected. ReferMe IQ routing needs approved vendor documentation and credentials. A saved request is the conversion point for an approved future integration. Never send the answers or contact information to analytics.
## Brand sources
TFA official website: https://www.tristatefa.com/
Masthead: https://www.tristatefa.com/files/103653/Tristate-Financial-Advisors-TFA-logo.png
Styles and type: https://www.tristatefa.com/files/103653/custom.css
