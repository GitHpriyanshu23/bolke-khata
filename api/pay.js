// GET /pay?u=<upi id>&a=<amount>&n=<customer>  (also /api/pay)
// The short link in the WhatsApp reminder. WhatsApp always makes https links tappable
// (raw upi:// links often aren't, and they're long), so this page hands over to the
// customer's UPI app: it tries to open it straight away and shows a big Pay button.

const VPA = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export default function handler(req, res) {
  const url = new URL(req.url, "http://x");
  const vpa = (url.searchParams.get("u") || "").trim();
  const amount = Number(url.searchParams.get("a"));
  const name = (url.searchParams.get("n") || "").replace(/[^\w .-]/g, "").slice(0, 30).trim();
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!VPA.test(vpa) || !(amount > 0 && amount <= 1000000)) {
    res.statusCode = 400;
    return res.end("<!doctype html><meta charset=utf-8><p>This payment link is not valid. / यह लिंक सही नहीं है।</p>");
  }
  const am = Math.round(amount * 100) / 100;
  const note = name ? `Bolke Khata - ${name}` : "Bolke Khata";
  const upi = `upi://pay?pa=${encodeURIComponent(vpa)}&am=${am}&cu=INR&tn=${encodeURIComponent(note)}`;
  const shown = `₹${am.toLocaleString("en-IN")}`;
  res.statusCode = 200;
  res.end(`<!doctype html>
<html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pay ${esc(shown)}</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#f6f1e7;font-family:system-ui,-apple-system,"Noto Sans Devanagari",sans-serif;color:#0b3d2e}
.card{width:min(92vw,380px);background:#fff;border-radius:24px;padding:28px 22px;box-shadow:0 10px 30px rgba(11,61,46,.12);text-align:center}
.amt{font-size:44px;font-weight:800;margin:6px 0 2px}
.to{color:#57534e;font-size:15px;word-break:break-all}
a.pay{display:block;margin:22px 0 12px;padding:16px;border-radius:16px;background:#0b3d2e;color:#fff;font-size:20px;font-weight:800;text-decoration:none}
button{border:0;background:#f5f5f4;border-radius:12px;padding:10px 14px;font-size:15px;font-weight:600;color:#0b3d2e}
.small{margin-top:16px;font-size:13px;color:#78716c;line-height:1.5}
</style></head><body><div class="card">
<div class="to">बकाया / Amount due</div>
<div class="amt">${esc(shown)}</div>
<div class="to">UPI: <b id="vpa">${esc(vpa)}</b></div>
<a class="pay" href="${esc(upi)}">UPI से भेजें · Pay ${esc(shown)}</a>
<button onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(vpa)}').then(()=>{this.textContent='Copied ✓'})">UPI ID कॉपी करें · Copy</button>
<p class="small">PhonePe, Google Pay, Paytm या कोई भी UPI ऐप खुलेगा।<br>Opens any UPI app on your phone.<br>Bolke Khata</p>
</div>
<script>if(/Android|iPhone|iPad/i.test(navigator.userAgent))setTimeout(function(){location.href=${JSON.stringify(upi)}},400)</script>
</body></html>`);
}
