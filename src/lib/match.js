import Fuse from "fuse.js";
import { toDevanagari } from "./script.js";

const norm = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[.,!?।"“”'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
// Rough Devanagari → Latin, then a consonant skeleton, so "चिंकी की मम्मी" and
// "Chinky ki mummy" give the same key ("cnk k m") while "Pinky ki mummy" does not.
const DEV = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh",
  ष: "sh", स: "s", ह: "h", ळ: "l", ड़: "r", ढ़: "rh", ज़: "z", फ़: "f", क़: "k", ख़: "kh", ग़: "g",
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri",
  "ं": "n", "ँ": "n", "ः": "h", "्": "", "़": "",
  ऎ: "e", ऒ: "o", ऑ: "o", ऍ: "e", "ॆ": "e", "ॊ": "o", "ॉ": "o", "ॅ": "e",
};
export function soundKey(str) {
  // Kannada is moved to Devanagari first, so "ರಮೇಶ್", "रमेश" and "Ramesh" share one key.
  const latin = [...toDevanagari(str || "")].map((ch) => DEV[ch] ?? ch).join("");
  return latin
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/chh|ch/g, "c")
    .replace(/sh/g, "s")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/h/g, "")
    .replace(/[aeiouy]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const variants = (c) => [c.display_name, c.name_hi, ...(c.aliases || [])].filter(Boolean).map(norm);
const firstWord = (s) => norm(s).split(" ")[0] || "";

// A fuzzy hit is only "sure" when the spoken name is one of the customer's names,
// or starts with the same word ("Ramesh bhai" → Ramesh). "Chinky ki mummy" vs
// "Pinky ki mummy" is close but not sure, so the app asks instead of guessing.
export function isSureMatch(c, spoken) {
  const s = norm(spoken);
  if (!s) return false;
  const vs = variants(c);
  if (vs.includes(s)) return true;
  // same sound in another script: "चिंकी की मम्मी" ↔ "Chinky ki mummy"
  const k = soundKey(spoken);
  if (k && vs.map(soundKey).includes(k)) return true;
  // same first real name word: "रमेश भाई" → रमेश. "गोलू" is not "गली वाले शर्मा जी":
  // गली is where he lives, not his name.
  const a = idKeys(spoken)[0];
  return Boolean(a && a.length >= 2 && vs.some((v) => idKeys(v)[0] === a));
}

// Words that describe a person but aren't their name: "बाजू वाले शुक्ला जी" and
// "गली वाले शर्मा जी" share "वाले" and "जी", which says nothing about who they are.
const FILLER = new Set(
  ("जी ji jee वाले वाला वाली wale wala wali vale vala के की का ke ki ka भाई bhai भैया bhaiya bhaiyya दीदी didi " +
    "आंटी aunty anty auntie अंकल uncle बेटे बेटा बेटी beta bete beti मम्मी mummy mummi मां माँ maa पापा papa सर sir " +
    "मैडम madam साहब sahab saab भाभी bhabhi बहन behen ताई tai काका kaka मामा mama चाचा chacha सेठ seth " +
    "ಅವರು ಅಣ್ಣ ಅಕ್ಕ ಸರ್ ಮೇಡಂ ಆಂಟಿ अण्णा ताई दादा dada").split(" "),
);
const coreKeys = (str) =>
  norm(str)
    .split(" ")
    .filter((w) => w && !FILLER.has(w) && !FILLER.has(toDevanagari(w)))
    .map(soundKey)
    .filter(Boolean);
// The words that name the person, without places: "गली वाले शर्मा जी" → [शर्मा].
const PLACE = new Set(["वाले", "वाला", "वाली", "wale", "wala", "wali", "vale", "vala", "vali", "वाल्या", "ವಾಲೆ"]);
const idKeys = (str) => {
  const ws = norm(str).split(" ");
  return ws
    .filter((w, n) => w && !FILLER.has(w) && !FILLER.has(toDevanagari(w)) && !PLACE.has(w) && !PLACE.has(ws[n + 1]))
    .map(soundKey)
    .filter(Boolean);
};
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// Does any real name word sound like one of the customer's? "चिंकी" ≈ "पिंकी" yes,
// "शुक्ला" vs "शर्मा" no. With no name words at all ("भैया जी"), anything may match.
// Different describing words mean different people: "कोने वाले शुक्ला जी" is not
// "बाजू वाले शुक्ला जी", even though both are Shukla ji.
const close = (a, b) => a === b || (lev(a, b) <= 1 && Math.max(a.length, b.length) >= 3);
function namesAlike(spoken, c) {
  const sk = coreKeys(spoken);
  if (!sk.length) return true;
  return variants(c).some((v) => {
    const ck = coreKeys(v);
    if (!sk.some((a) => ck.some((b) => close(a, b)))) return false;
    const sid = idKeys(spoken);
    const cid = idKeys(v);
    if (sid.length && cid.length && !sid.some((a) => cid.some((b) => close(a, b)))) return false; // only the place matched
    const extraSpoken = sk.some((a) => !ck.some((b) => close(a, b)));
    const extraTheirs = ck.some((b) => !sk.some((a) => close(a, b)));
    return !(extraSpoken && extraTheirs);
  });
}

// Returns { match, candidates, sure }.
export function matchCustomer(customers, spoken, llmId) {
  if (llmId) {
    const c = customers.find((x) => x.id === llmId);
    if (c && (!spoken || isSureMatch(c, spoken))) return { match: c, candidates: [c], sure: true };
    // AI guessed a look-alike (e.g. Pinky for "Chinky"): ignore it and match locally.
  }
  if (!spoken) return { match: null, candidates: [], sure: false };

  // Exact sound match first (works across Devanagari / Latin spellings).
  const key = soundKey(spoken);
  if (key) {
    const hits = customers.filter((c) => variants(c).some((v) => soundKey(v) === key));
    if (hits.length === 1) return { match: hits[0], candidates: hits, sure: true };
    if (hits.length > 1) return { match: null, candidates: hits.slice(0, 3), sure: false };
  }

  // Same name word, any script or spelling: "Shukla ji" finds both "बाजू वाले शुक्ला जी"
  // and "कोने वाले शुक्ला जी" (two of them → ask which).
  const sk = coreKeys(spoken);
  if (sk.length) {
    const named = customers.filter((c) => {
      const ck = variants(c).flatMap(coreKeys);
      const cid = variants(c).flatMap(idKeys);
      const sid = idKeys(spoken);
      return sk.every((k) => ck.includes(k)) && (!cid.length || !sid.length || sid.some((k) => cid.includes(k)));
    });
    if (named.length === 1) return { match: named[0], candidates: named, sure: isSureMatch(named[0], spoken) || sk.length === coreKeys(named[0].display_name).length };
    if (named.length > 1) return { match: null, candidates: named.slice(0, 3), sure: false };
  }

  const fuse = new Fuse(customers, {
    keys: ["display_name", "name_hi", "aliases"],
    includeScore: true,
    threshold: 0.45,
    ignoreLocation: true,
  });
  // Fuzzy hits that only share filler words ("वाले", "जी") are a new person, not a look-alike.
  const res = fuse.search(toDevanagari(spoken).trim()).filter((r) => namesAlike(spoken, r.item));
  if (!res.length) return { match: null, candidates: [], sure: false };
  const [a, b] = res;
  // Ambiguous if a second result is nearly as good (e.g. two "Sharma ji").
  if (b && b.score - a.score < 0.12) {
    const close = res.filter((r) => r.score - a.score < 0.12).slice(0, 3).map((r) => r.item);
    return { match: null, candidates: close, sure: false };
  }
  return { match: a.item, candidates: [a.item], sure: isSureMatch(a.item, spoken) };
}
