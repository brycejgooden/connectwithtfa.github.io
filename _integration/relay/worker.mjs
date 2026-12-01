// Receives only write requests. Do not log bodies, upstream URLs or credentials.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error();
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let raw = "", size = 0;
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8192) { await reader.cancel(); throw Error(); }
    raw += decoder.decode(value,{stream:true});
  }
  return JSON.parse(raw + decoder.decode());
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = {"Cache-Control":"no-store","Vary":"Origin","Content-Type":"application/json","X-Content-Type-Options":"nosniff"};
    const reply = (status, body = {}) => new Response(status === 204 ? null : JSON.stringify(body), {status,headers});
    if (!origin || origin !== env.FORM_ORIGIN || new URL(request.url).pathname !== "/consultation") return reply(403);
    Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"});
    if (request.method === "OPTIONS") return reply(204);
    if (request.method !== "POST") return reply(405);
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return reply(415);
    if (!env.RELAY_SECRET || env.RELAY_SECRET.length < 40 ||
        !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.APPS_SCRIPT_URL)) return reply(503);
    try {
      const {success} = await env.INTAKE_LIMIT.limit({key:request.headers.get("CF-Connecting-IP") || "unknown"});
      if (!success) return reply(429);
    } catch { return reply(503); }
    let p;
    try { p = await readBody(request); } catch { return reply(400); }
    if (!p || !ID.test(p.requestId) || p.website !== "" || !["live","demo"].includes(p.mode)) return reply(400);
    // Reject real contact information at the relay in demo mode as well as in Apps Script.
    const mode = env.MODE === "live" ? "live" : "demo";
    const f = p.fields;
    if (p.mode !== mode || !f || (mode === "demo" && (f.first?.trim?.() !== "Taylor" ||
        f.last?.trim?.() !== "Sample" || f.email !== "taylor@example.com" ||
        String(f.phone).replace(/\D/g,"") !== "2025550141"))) return reply(400);
    try {
      // ContentService redirects to a short-lived Google content URL. Only follow with GET.
      const signal = AbortSignal.timeout(25000);
      let upstream = await fetch(env.APPS_SCRIPT_URL,{method:"POST",redirect:"manual",signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:env.RELAY_SECRET,payload:p})});
      if ([302,303].includes(upstream.status)) {
        const next = new URL(upstream.headers.get("Location"));
        if (next.origin !== "https://script.googleusercontent.com") return reply(502);
        upstream = await fetch(next.href,{method:"GET",redirect:"error",signal});
      }
      if (!upstream.ok) return reply(502);
      const receipt = await upstream.json();
      if (receipt.error) return reply(({invalid:400,conflict:409,busy:503})[receipt.error] || 502);
      if (receipt.saved !== true || receipt.leadId !== p.requestId || receipt.requestId !== p.requestId ||
          receipt.mode !== mode || typeof receipt.created !== "boolean") return reply(502);
      return reply(200,{saved:true,requestId:p.requestId,leadId:p.requestId,created:receipt.created,mode});
    } catch { return reply(502); }
  }
};
