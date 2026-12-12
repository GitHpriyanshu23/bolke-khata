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
  const fw = firstWord(s);
  if (fw.length >= 2 && vs.some((v) => firstWord(v) === fw)) return true;
  // same sound in another script: "चिंकी की मम्मी" ↔ "Chinky ki mummy"
  const k = soundKey(spoken);
  const kfw = k.split(" ")[0];
  const keys = vs.map(soundKey);
  return Boolean(k) && (keys.includes(k) || (kfw.length >= 2 && keys.some((v) => v.split(" ")[0] === kfw)));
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

  const fuse = new Fuse(customers, {
    keys: ["display_name", "name_hi", "aliases"],
    includeScore: true,
    threshold: 0.45,
    ignoreLocation: true,
  });
  const res = fuse.search(toDevanagari(spoken).trim());
  if (!res.length) return { match: null, candidates: [], sure: false };
  const [a, b] = res;
  // Ambiguous if a second result is nearly as good (e.g. two "Sharma ji").
  if (b && b.score - a.score < 0.12) {
    const close = res.filter((r) => r.score - a.score < 0.12).slice(0, 3).map((r) => r.item);
    return { match: null, candidates: close, sure: false };
  }
  return { match: a.item, candidates: [a.item], sure: isSureMatch(a.item, spoken) };
}
