// Public configuration. Never place a spreadsheet ID or secret here.
window.TFA_CONFIG = {
  endpoint: "", // HTTPS relay URL ending in /consultation
  mode: "demo",
  // Supply a synchronous check from the approved consent manager in production.
  hasMarketingConsent: () => false,
  allowMetaLead: false
};
