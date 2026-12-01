"use strict";
const form = document.querySelector("#request");
const button = form.querySelector("button");
const errorBox = document.querySelector("#error");
const settings = window.TFA_CONFIG;
const demo = settings.mode !== "live";
const OPTIONS = {
  "timeline": [
    "Prefer not to say",
    "Already retired",
    "Within a year",
    "In 1\u20135 years",
    "In 6\u201310 years",
    "More than 10 years from now",
    "Still figuring it out"
  ],
  "office": [
    "Philadelphia",
    "Pittsburgh",
    "Washington DC",
    "Wilmington"
  ],
  "topic": [
    "Preparing to retire",
    "Creating income in retirement",
    "Understanding Social Security timing",
    "Reviewing a workplace retirement plan",
    "Managing investments in retirement",
    "I\u2019m not sure where to start"
  ],
  "method": [
    "No preference",
    "Email",
    "Phone"
  ],
  "time": [
    "No preference",
    "Morning",
    "Afternoon"
  ]
};
const keys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","placement","campaign_id","adset_id","ad_id"];
const storagePrefix = "tfa.consultation." + location.pathname + ".";
function remember(key, value) {
  try { sessionStorage.setItem(storagePrefix + key, JSON.stringify(value)); } catch {}
}
function recall(key) {
  try { return JSON.parse(sessionStorage.getItem(storagePrefix + key)); } catch { return null; }
}
for (const [name, choices] of Object.entries(OPTIONS)) {
  const select = form.elements[name];
  if (select.required) select.add(new Option("Select an option", ""));
  for (const choice of choices) select.add(new Option(choice, choice));
}
const query = new URLSearchParams(location.search);
function normalizeCity(value) { return (value || "").toLowerCase().replace(/[.\s_-]/g, ""); }
const city = normalizeCity(query.get("city") || query.get("office"));
const office = OPTIONS.office.find(value => normalizeCity(value) === city);
if (office) form.elements.office.value = office;
// A newly tagged visit starts a new attribution set. Refreshes and untagged returns retain it.
const attribution = keys.some(k => query.has(k)) ? {} : (recall("attribution") || {});
for (const key of keys) {
  const value = query.get(key);
  if (value && value.length <= 120 && !/[\x00-\x1f\x7f]/.test(value)) attribution[key] = value;
}
remember("attribution", attribution);
let requestId = recall("pending") || crypto.randomUUID();
remember("pending", requestId);
document.querySelector("#demo").hidden = !demo;
button.disabled = false;

function trackConfirmed(receipt) {
  // This site does not load a tracker. Contact permission is independent of analytics consent.
  if (demo || receipt.mode !== "live" || receipt.created !== true || !settings.allowMetaLead) return;
  try {
    if (settings.hasMarketingConsent?.() === true && typeof window.fbq === "function") {
      window.fbq("track", "Lead", {}, {eventID: receipt.leadId});
    }
  } catch { /* Analytics must never interfere with confirmation. */ }
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (button.disabled) return;
  errorBox.textContent = "";
  button.disabled = true;
  button.textContent = "Submitting…";
  form.setAttribute("aria-busy", "true");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const fields = Object.fromEntries(new FormData(form));
    const website = fields.website;
    delete fields.website;
    if (!fields.first.trim() || !fields.last.trim()) throw Error("Enter your first and last name.");
    const digits = fields.phone.replace(/\D/g,"");
    if (!/^[+\d().\s-]+$/.test(fields.phone) || !/^\d{7,15}$/.test(digits)) throw Error("Enter a valid phone number.");
    if (demo && !(fields.first.trim() === "Taylor" && fields.last.trim() === "Sample" &&
        fields.email.trim() === "taylor@example.com" && digits === "2025550141"))
      throw Error("Please use the fictional contact details shown at the top of the form.");
    if (!settings.endpoint) throw Error("This form is awaiting its private spreadsheet connection. No request was sent.");
    const response = await fetch(settings.endpoint, {
      method:"POST", mode:"cors", credentials:"omit", referrerPolicy:"no-referrer",
      headers:{"Content-Type":"application/json"}, signal:controller.signal,
      body:JSON.stringify({fields, attribution, website, requestId, mode:demo ? "demo" : "live"})
    });
    if (response.status === 409) {
      requestId = crypto.randomUUID();
      remember("pending", requestId);
      throw Error("Your earlier request was saved with different details. Submit again only to send a separate request.");
    }
    if (response.status === 400) throw Error("Check the form details and office selection, then try again.");
    if (response.status === 429) throw Error("Please wait a minute before trying again.");
    const receipt = await response.json().catch(() => null);
    if (!response.ok || !receipt || receipt.saved !== true || receipt.requestId !== requestId ||
        receipt.leadId !== requestId || receipt.mode !== (demo ? "demo" : "live"))
      throw Error("Receipt could not be confirmed. Please retry with the same details.");
    remember("pending", null);
    trackConfirmed(receipt);
    form.reset();
    form.hidden = true;
    document.querySelector("#message").textContent = demo
      ? "Your fictional request was saved. No advisor will contact you."
      : "A Tristate Financial Advisors team member will reach out about your retirement consultation.";
    const thanks = document.querySelector("#thanks");
    thanks.hidden = false;
    thanks.focus();
  } catch (e) {
    errorBox.textContent = (e.name === "AbortError" || e instanceof TypeError)
      ? "Receipt could not be confirmed. Please retry with the same details." : e.message;
  } finally {
    clearTimeout(timeout);
    form.removeAttribute("aria-busy");
    button.disabled = false;
    button.textContent = "Request my consultation";
  }
});
