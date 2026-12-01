const form = document.querySelector("form");
const endpoint = window.TFA_CONFIG.endpoint;
const config = { demo: !endpoint, options: {"timeline":["Prefer not to say","Already retired","Within a year","In 1–5 years","In 6–10 years","More than 10 years from now","Still figuring it out"],"state":["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","District of Columbia","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming","American Samoa","Guam","Northern Mariana Islands","Puerto Rico","U.S. Virgin Islands"],"assetLevel":["Prefer not to say","Under $100,000","$100,000 to under $250,000","$250,000 to under $500,000","$500,000 to under $1 million","$1 million or more"],"topic":["Preparing to retire","Creating income in retirement","Understanding Social Security timing","Reviewing a workplace retirement plan","Managing investments in retirement","I’m not sure where to start"],"method":["No preference","Email","Phone"],"time":["No preference","Morning","Afternoon"]}, keys: ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","placement","campaign_id","adset_id","ad_id"] };
for (const [name, choices] of Object.entries(config.options)) {
  const select = form.elements[name];
  if (select.required) select.add(new Option("Select an option", ""));
  for (const choice of choices) select.add(new Option(choice, choice));
}
document.querySelector("#demo").hidden = false;
const params = new URLSearchParams(location.search);
const attribution = {};
for (const key of config.keys) {
  const value = params.get(key);
  if (value && /^[\w .|()/-]{1,120}$/.test(value)) attribution[key] = value;
}
const requestId = crypto.randomUUID();
form.querySelector("button").disabled = false;
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button");
  if (button.disabled) return;
  const error = document.querySelector("#error");
  error.textContent = "";
  button.disabled = true;
  button.textContent = "Submitting…";
  try {
    const fields = Object.fromEntries(new FormData(form));
    fields.city = fields.city.trim();
    if (!fields.city) throw Error("Enter your city or town.");
    if (!/^[+\d().\s-]+$/.test(fields.phone) || !/^\d{7,15}$/.test(fields.phone.replace(/\D/g,""))) throw Error("Enter a phone number with 7 to 15 digits.");
    if (!fields.first.trim() || !fields.last.trim()) throw Error("Enter your first and last name.");
    if (!config.demo) {
    if (!/example\.(com|org|net)$/i.test(fields.email.trim().split("@").pop())) throw Error("Testing only: use a fictional email at example.com, example.org or example.net.");
    const testPayload = {fields,attribution,requestId};
    const response = await fetch(endpoint, {method:"POST", body:new URLSearchParams({payload:JSON.stringify(testPayload)})});
    if (response.type === "opaque") throw Error("Unable to verify spreadsheet storage.");
    if (!response.ok) throw Error(response.status === 400 ? "Please check your answers and try again." : "Your request could not be saved. Please try again.");
    const receipt = await response.json();
    if (receipt.saved !== true || receipt.requestId !== requestId) throw Error("We could not confirm receipt. Please check the spreadsheet before retrying.");
    // This form currently accepts fictional test submissions only.
    // Keep conversion tracking disabled until a reviewed production flow exists.
    // In that flow, emit CompleteRegistration once per confirmed real receipt,
    // only with approved tracking consent and without form data.

    }
    form.reset();
    form.hidden = true;
    document.querySelector("#message").textContent = config.demo ? "Your sample consultation request is complete. This preview does not contact an advisor." : "Your test consultation request was saved to Google Sheets. No advisor will be notified.";
    const thanks = document.querySelector("#thanks");
    thanks.hidden = false;
    thanks.focus();
  } catch (e) { error.textContent = e instanceof TypeError ? "The connection could not be completed. Check Google Sheets for your test row before retrying. The browser could not confirm storage." : e.message; } finally { button.disabled = false; button.textContent = "Request my consultation"; }
});
