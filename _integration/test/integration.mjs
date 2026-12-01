// Run with Node 22+ from any directory. All data and Google services are simulated.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {createHash,randomUUID} from "node:crypto";
import relay from "../relay/worker.mjs";
const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
const secret = "s".repeat(64), origin = "https://brycejgooden.github.io", rows = [];
const headers = "Lead ID|Timestamp|First Name|Last Name|Email|Phone|Office Location|Service Interest|Contact Method|Contact Consent|Source|Medium|Campaign|Ad Set|Advertisement|Placement|Lead Status".split("|");
const sheet = {getLastColumn:()=>20,getLastRow:()=>rows.length+1,getSheetId:()=>0,
  getRange:()=>({getDisplayValues:()=>[headers],createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>{
    const hit=rows.find(row=>row[0].userEnteredValue.stringValue===id);
    return hit && {getNote:()=>hit[0].note};
  }})})})};
const ctx = vm.createContext({
  ContentService:{MimeType:{JSON:"json"},createTextOutput:body=>({setMimeType:()=>JSON.parse(body)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>true,releaseLock(){}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>({RELAY_SECRET:secret,MODE:"demo",SHEET_ID:"test"})[k]})},
  SpreadsheetApp:{openById:()=>({getName:()=>"TFA | Retirement Consultation Leads",getSheetByName:()=>sheet,getId:()=>"test"})},
  Utilities:{DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},computeDigest:(_,s)=>createHash("sha256").update(s).digest(),base64EncodeWebSafe:b=>b.toString("base64url")},
  Sheets:{Spreadsheets:{batchUpdate:r=>rows.push(r.requests[0].appendCells.rows[0].values)}}
});
vm.runInContext(read("../apps-script/Code.gs"),ctx);
const env = {MODE:"demo",FORM_ORIGIN:origin,APPS_SCRIPT_URL:"https://script.google.com/macros/s/test/exec",RELAY_SECRET:secret,INTAKE_LIMIT:{limit:async()=>({success:true})}};
let receipt;
globalThis.fetch = async (url,init) => {
  if (url === env.APPS_SCRIPT_URL) {
    receipt=ctx.doPost({postData:{contents:init.body}});
    return new Response(null,{status:302,headers:{Location:"https://script.googleusercontent.com/content"}});
  }
  assert.equal(init.method,"GET"); assert.equal(init.body,undefined);
  return Response.json(receipt);
};
const fields = {first:"Taylor",last:"Sample",phone:"202-555-0141",email:"taylor@example.com",topic:"Preparing to retire",method:"Email",timeline:"Within a year",time:"Morning",consent:"on",office:"Wilmington"};
const p = {fields,mode:"demo",website:"",requestId:randomUUID(),attribution:{utm_source:"ig",utm_medium:"paid_social",utm_campaign:"B",utm_term:"east",utm_content:"=1+1",placement:"stories"}};
const send=(payload,overrides={})=>relay.fetch(new Request("https://relay.example/consultation",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(payload)}),{...env,...overrides});
assert.equal((await (await send(p)).json()).created,true);
assert.equal((await (await send(p)).json()).created,false);
assert.equal((await send({...p,fields:{...fields,time:"Afternoon"}})).status,409);
assert.equal(rows.length,1); assert.equal(rows[0].length,17);
assert.deepEqual(rows[0].slice(10).map(c=>c.userEnteredValue.stringValue).join("|"),"ig|paid_social|B|east|=1+1|stories|New");
assert.match(rows[0][7].note,/Within a year/);
for (const patch of [{office:"Charlotte"},{email:"real@example.org"},{consent:""}])
  assert.equal((await send({...p,fields:{...fields,...patch}})).status,400);
assert.equal((await send({...p,website:"bot"})).status,400);
assert.equal((await send(p,{RELAY_SECRET:"wrong".repeat(12)})).status,502);
assert.equal((await send(p,{INTAKE_LIMIT:{limit:async()=>({success:false})}})).status,429);
assert.equal((await send(p,{FORM_ORIGIN:"https://another.example"})).status,403);
const preflight=await relay.fetch(new Request("https://relay.example/consultation",{method:"OPTIONS",headers:{Origin:origin}}),env);
assert.equal(preflight.status,204);assert.equal(preflight.headers.get("Access-Control-Allow-Origin"),origin);
globalThis.fetch=async()=>Response.json({saved:true,requestId:"wrong"});
assert.equal((await send(p)).status,502);
assert.equal(rows.length,1);
console.log("Passed mock relay-to-Apps-Script tests: save, mapping, notes, retry, conflict, text cells, invalid fields, demo gate, rate limit, CORS, secret and receipt verification.");
