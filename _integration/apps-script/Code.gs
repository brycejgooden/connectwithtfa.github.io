// Bound to the private workbook. Add the Google Sheets API advanced service (Sheets v4).
const TITLE = "TFA | Retirement Consultation Leads";
const TAB = "Lead Submissions";
const HEADERS = ["Lead ID","Timestamp","First Name","Last Name","Email","Phone","Office Location","Service Interest","Contact Method","Contact Consent","Source","Medium","Campaign","Ad Set","Advertisement","Placement","Lead Status"];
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
const TAGS = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","placement","campaign_id","adset_id","ad_id"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function headersOK(sheet) {
  return sheet.getLastColumn() >= HEADERS.length &&
    sheet.getRange(1,1,1,HEADERS.length).getDisplayValues()[0].every((v,i) => v === HEADERS[i]);
}
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book || book.getName() !== TITLE) throw Error("Open the named spreadsheet and run setup in its bound script.");
  const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
  if (!sheet.getLastRow()) sheet.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);
  if (!headersOK(sheet)) throw Error("Check row 1. Existing cells were left intact.");
  sheet.setFrozenRows(1);
  PropertiesService.getScriptProperties().setProperty("SHEET_ID", book.getId());
}
function json(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return json({ok:false}); }
function plain(value) { return value && typeof value === "object" && !Array.isArray(value); }
function clean(value, max) { return typeof value === "string" && value.length <= max && !/[\x00-\x1f\x7f]/.test(value); }
function valid(p, mode) {
  if (!plain(p) || !UUID.test(p.requestId) || p.mode !== mode || p.website !== "" || !plain(p.fields) || !plain(p.attribution)) return false;
  const f = p.fields;
  if (Object.keys(f).length !== 10 || !Object.entries(OPTIONS).every(([k,v]) => v.includes(f[k]))) return false;
  if (![f.first,f.last].every(n => clean(n,60) && n.trim().length > 0)) return false;
  if (!clean(f.email,180) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) return false;
  if (!clean(f.phone,25) || !/^[+\d(). -]+$/.test(f.phone) || !/^\d{7,15}$/.test(f.phone.replace(/\D/g,"")) || f.consent !== "on") return false;
  if (!Object.entries(p.attribution).every(([k,v]) => TAGS.includes(k) && clean(v,120))) return false;
  return mode === "live" || (f.first.trim() === "Taylor" && f.last.trim() === "Sample" && f.email === "taylor@example.com" && f.phone.replace(/\D/g,"") === "2025550141");
}
function digest(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8));
}
function cell(value, note) {
  const result = {userEnteredValue:{stringValue:String(value)}};
  if (note) result.note = note;
  return result;
}
function saveLead(p, mode, props) {
  const book = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  const sheet = book.getSheetByName(TAB);
  if (book.getName() !== TITLE || !sheet || !headersOK(sheet)) throw Error("Schema unavailable");
  const f = p.fields, a = p.attribution;
  const ordered = [mode,f.first.trim(),f.last.trim(),f.email.trim(),f.phone.replace(/\D/g,""),f.office,f.topic,f.method,f.timeline,f.time,f.consent,...TAGS.map(k=>a[k] || "")];
  const fingerprint = digest(JSON.stringify(ordered));
  const rows = sheet.getLastRow();
  const match = rows > 1 && sheet.getRange(2,1,rows-1,1).createTextFinder(p.requestId).matchEntireCell(true).findNext();
  if (match && match.getNote() !== fingerprint) return {error:"conflict"};
  if (!match) {
    const values = [cell(p.requestId,fingerprint),cell(new Date().toISOString()),cell(f.first.trim()),cell(f.last.trim()),cell(f.email.trim()),cell(f.phone),cell(f.office),
      cell(f.topic,"Retirement timeline: " + f.timeline),cell(f.method,"Preferred contact time: " + f.time),
      cell("Yes","Consultation contact permission v1. I agree that Tristate Financial Advisors may contact me about my consultation request."),
      cell(a.utm_source || ""),cell(a.utm_medium || ""),cell(a.utm_campaign || "",a.campaign_id),cell(a.utm_term || "",a.adset_id),
      cell(a.utm_content || "",a.ad_id),cell(a.placement || ""),cell("New")];
    Sheets.Spreadsheets.batchUpdate({requests:[{appendCells:{sheetId:sheet.getSheetId(),rows:[{values}],fields:"userEnteredValue,note"}}]},book.getId());
  }
  return {saved:true,requestId:p.requestId,leadId:p.requestId,created:!match,mode};
}
function doPost(e) {
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 10000) return json({error:"invalid"});
    const envelope = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty("RELAY_SECRET");
    if (!secret || secret.length < 40 || !plain(envelope) || typeof envelope.secret !== "string" || envelope.secret !== secret) return json({error:"denied"});
    const mode = props.getProperty("MODE") === "live" ? "live" : "demo";
    if (!valid(envelope.payload, mode)) return json({error:"invalid"});
    lock = LockService.getScriptLock();
    if (!lock.tryLock(8000)) return json({error:"busy"});
    return json(saveLead(envelope.payload, mode, props));
  } catch { return json({error:"unavailable"}); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
