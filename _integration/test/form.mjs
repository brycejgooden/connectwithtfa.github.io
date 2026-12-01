import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
const source=readFileSync(new URL("../../form.js",import.meta.url),"utf8");
async function run({mode="demo",consent=false,created=true,invalid=false,save=true}={}) {
  const fields={first:"Taylor",last:"Sample",email:"taylor@example.com",phone:"202-555-0141",office:"",topic:"Preparing to retire",method:"Email",timeline:"Within a year",time:"Morning",consent:"on",website:""};
  const elements=Object.fromEntries(Object.keys(fields).map(k=>[k,{add(){},value:""}]));
  const button={}, error={}, thanks={hidden:true,focus(){}},message={},demo={}, events=[], sent=[];
  let submit;
  const form={elements,querySelector:()=>button,addEventListener:(_,fn)=>submit=fn,setAttribute(){},removeAttribute(){},reset(){}};
  const ctx={document:{querySelector:k=>({"#request":form,"#error":error,"#thanks":thanks,"#demo":demo,"#message":message})[k]},
   window:{TFA_CONFIG:{mode,endpoint:"https://relay.example/consultation",allowMetaLead:true,hasMarketingConsent:()=>consent},fbq:(...args)=>events.push(args)},
   URLSearchParams,location:{pathname:"/connect/",search:"?city=washington-dc&utm_content=video"},Option:class{},FormData:class{*[Symbol.iterator](){yield* Object.entries(fields);}},
   crypto:{randomUUID},AbortController,setTimeout,clearTimeout,sessionStorage:{getItem(){return null},setItem(){}},
   fetch:async(_,init)=>{const p=JSON.parse(init.body);sent.push(p);return Response.json({saved:save,created,mode,requestId:p.requestId,leadId:invalid?"wrong":p.requestId});}};
  vm.runInNewContext(source,ctx);
  assert.equal(elements.office.value,"Washington DC");fields.office="Philadelphia";
  await submit({preventDefault(){}});
  assert.equal(sent[0].fields.office,"Philadelphia");assert.equal(sent[0].attribution.utm_content,"video");
  assert.equal(button.disabled,false);return {thanks,events,error};
}
assert.equal((await run()).thanks.hidden,false);
assert.equal((await run({consent:true})).events.length,0);
assert.equal((await run({mode:"live",consent:false})).events.length,0);
assert.equal((await run({mode:"live",consent:true,created:false})).events.length,0);
assert.equal((await run({mode:"live",consent:true})).events.length,1);
for(const options of [{invalid:true},{save:false}]) {
 const result=await run({mode:"live",consent:true,...options});
 assert.equal(result.thanks.hidden,true);assert.equal(result.events.length,0);assert.ok(result.error.textContent);
}
console.log("Passed frontend simulations: city override, attribution, confirmation, failed receipts and consent-aware Pixel.");
