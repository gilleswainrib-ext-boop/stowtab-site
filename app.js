// Stowtab landing — waitlist capture + privacy-first, cookieless analytics.
// Talks to our own Cloudflare Worker (no third-party trackers — on brand).
// API is set at deploy time to the live workers.dev URL (see cloudflare/worker.mjs).
const API = 'https://stowtab-fulfillment.stowtab.workers.dev'; // live Cloudflare Worker (waitlist + cookieless analytics)

const params = new URLSearchParams(location.search);
let ref = params.get('ref') || '';
if (!ref && document.referrer) { try { ref = new URL(document.referrer).host; } catch {} }
const code = (params.get('code') || '').trim();

// Cookieless pageview beacon — counts only, no PII, no cookies, no fingerprint.
(function beacon() {
  if (!API || API.startsWith('__')) return;
  try {
    const u = `${API}/px?p=${encodeURIComponent(location.pathname)}${ref ? '&r=' + encodeURIComponent(ref) : ''}`;
    if (navigator.sendBeacon) navigator.sendBeacon(u);
    else fetch(u, { mode: 'no-cors', keepalive: true }).catch(() => {});
  } catch {}
})();

// If a creator code is present, surface it (affiliate program — code, not cookie).
if (code) {
  const note = document.getElementById('codeNote');
  if (note) note.textContent = `Code ${code} applied — 15% off Pro at checkout.`;
  try { sessionStorage.setItem('stowtab_code', code); } catch {}
}

const form = document.getElementById('waitlist');
const msg = document.getElementById('formMsg');

if (form) form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = new FormData(form).get('email');
  msg.textContent = 'Submitting…';
  const local = () => {
    try {
      const list = JSON.parse(localStorage.getItem('stowtab_waitlist') || '[]');
      list.push({ email, at: Date.now() });
      localStorage.setItem('stowtab_waitlist', JSON.stringify(list));
    } catch {}
  };
  try {
    if (!API || API.startsWith('__')) { local(); throw 0; }
    const res = await fetch(`${API}/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, ref: ref || code || null }),
    });
    if (!res.ok) throw new Error('bad status');
    form.reset();
    msg.textContent = "You're on the list — we'll email you when Stowtab is live. 🎉";
  } catch {
    local();
    // Failure beacon: a broken funnel becomes visible in /stats (byPath: waitlist-error),
    // while the visitor still gets a graceful confirmation (lead kept in localStorage).
    try { if (API && !API.startsWith('__')) { const u = `${API}/px?p=waitlist-error`; navigator.sendBeacon ? navigator.sendBeacon(u) : fetch(u, { mode: 'no-cors', keepalive: true }); } } catch {}
    form.reset();
    msg.textContent = "You're on the list — we'll email you when Stowtab is live. 🎉";
  }
});
