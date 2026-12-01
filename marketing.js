// Enable only after TFA confirms Meta dataset eligibility and consent requirements.
const META_APPROVED = false;
const PIXEL_ID = '1844063193685889';
const allowed = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','placement','campaign_id','adset_id','ad_id'];
const params = new URLSearchParams(location.search);
const attribution = new URLSearchParams();
for (const key of allowed) {
 const value = params.get(key);
 if (value && /^[\w .|()/-]{1,120}$/.test(value)) attribution.set(key,value);
}
const next = document.getElementById('continue');
next.href = next.getAttribute('href') + (attribution.size ? '?' + attribution.toString() : '');
// Remove query parameters before any third-party script is loaded.
history.replaceState(null,'',location.pathname);
if (META_APPROVED) {
 document.getElementById('tracking').hidden = false;
 document.getElementById('decline').onclick = () => { location.href = next.href; };
 document.getElementById('accept').onclick = () => {
  document.getElementById('tracking').hidden = true;
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('set','autoConfig',false,PIXEL_ID);
  fbq('init',PIXEL_ID);
  fbq('track','PageView');
 };
}
