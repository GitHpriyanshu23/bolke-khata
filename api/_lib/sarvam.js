// Sarvam calls with backup keys. Set SARVAM_API_KEY, and optionally SARVAM_API_KEY_2,
// SARVAM_API_KEY_3 (or a comma-separated SARVAM_API_KEYS). If a key is out of credit,
// rate-limited or rejected, the same request is retried with the next key.

export function sarvamKeys() {
  const list = [
    process.env.SARVAM_API_KEY,
    process.env.SARVAM_API_KEY_2,
    process.env.SARVAM_API_KEY_3,
    ...(process.env.SARVAM_API_KEYS || "").split(","),
  ]
    .map((k) => (k || "").trim())
    .filter(Boolean);
  return [...new Set(list)];
}

export const hasSarvam = () => sarvamKeys().length > 0;

// Statuses that mean "this key can't do it right now, try another one".
const KEY_PROBLEM = new Set([401, 402, 403, 429]);
const looksLikeQuota = (msg) => /credit|quota|limit|exhaust|insufficient|balance|subscription/i.test(msg || "");

// Remembers which key last worked, so a warm server doesn't keep hitting an empty key first.
let preferred = 0;

// Returns { status, json, keyIndex } from the first key that answers properly.
// Pass keyIndex to use one key only (a document job can only be read with the key that made it).
export async function sarvamFetch(url, { method = "POST", headers = {}, body, keyIndex } = {}) {
  const keys = sarvamKeys();
  if (!keys.length) throw new Error("No SARVAM_API_KEY configured");
  let last;
  const tries = keyIndex == null ? keys.length : 1;
  for (let n = 0; n < tries; n++) {
    const idx = keyIndex ?? (preferred + n) % keys.length;
    let r;
    try {
      r = await fetch(url, { method, headers: { ...headers, "api-subscription-key": keys[idx] }, body });
    } catch (e) {
      last = { status: 0, json: { error: { message: e.message } } };
      continue; // network hiccup: try the next key
    }
    const json = await r.json().catch(() => ({}));
    const msg = json.error?.message || json.message || "";
    if (r.ok) {
      if (idx !== preferred) console.warn(`sarvam: switched to key #${idx + 1}`);
      preferred = idx;
      return { status: r.status, json, keyIndex: idx };
    }
    last = { status: r.status, json, keyIndex: idx };
    if (KEY_PROBLEM.has(r.status) || r.status >= 500 || looksLikeQuota(msg)) {
      console.warn(`sarvam key #${idx + 1} failed (${r.status}: ${msg || "error"})${n + 1 < keys.length ? ", trying next key" : ""}`);
      continue;
    }
    return last; // a real request error (bad input): another key won't help
  }
  return last;
}
