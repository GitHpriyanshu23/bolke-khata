// Converts between Devanagari (Hindi, Marathi) and Kannada script.
// Indian scripts share one layout in Unicode (they come from ISCII), so most letters
// sit exactly 0x380 apart; only a few letters need fixing by hand.
const DEV0 = 0x0900;
const KAN0 = 0x0c80;
const OFFSET = KAN0 - DEV0;

const isDev = (cp) => cp >= 0x0900 && cp <= 0x097f;
const isKan = (cp) => cp >= 0x0c80 && cp <= 0x0cff;

export const hasDevanagari = (s) => /[ऀ-ॿ]/.test(s || "");
export const hasKannada = (s) => /[ಀ-೿]/.test(s || "");
export const hasIndic = (s) => /[ऀ-෿]/.test(s || "");
export const isLatin = (s) => /[a-z]/i.test(s || "") && !hasIndic(s);

// Devanagari letters with no Kannada twin → the closest Kannada letter.
const DEV_FIX = {
  "ँ": "ಂ", // ँ → ಂ
  "ऑ": "ಆ", // ऑ → ಆ
  "ऍ": "ಎ", // ऍ → ಎ
  "ॉ": "ೊ", // ॉ → ೊ
  "ॅ": "ೆ", // ॅ → ೆ
  "़": "", // nukta
  "क़": "ಕ", "ख़": "ಖ", "ग़": "ಗ", "ज़": "ಜ",
  "ड़": "ಡ", "ढ़": "ಢ", "फ़": "ಫ", "य़": "ಯ",
  "।": ".", "॥": ".",
};
// Kannada letters with no common Devanagari twin.
const KAN_FIX = {
  "ಎ": "ए", // ಎ → ए
  "ಒ": "ओ", // ಒ → ओ
  "ೆ": "े", // ೆ → े
  "ೊ": "ो", // ೊ → ो
  "ಱ": "र", // ಱ → र
  "ೞ": "ळ", // ೞ → ळ
};

const CONSONANT = /[ಕ-ಹ]$/;

export function devToKannada(s) {
  if (!s) return s;
  const out = [...s]
    .map((ch) => {
      if (ch in DEV_FIX) return DEV_FIX[ch];
      const cp = ch.codePointAt(0);
      return isDev(cp) ? String.fromCodePoint(cp + OFFSET) : ch;
    })
    .join("");
  // Hindi drops the last vowel ("रमेश" is "Ramesh"); Kannada writes that with ್ ("ರಮೇಶ್").
  return out
    .split(/(\s+)/)
    .map((w) => (CONSONANT.test(w) ? w + "್" : w))
    .join("");
}

export function kannadaToDev(s) {
  if (!s) return s;
  return [...s]
    .map((ch) => {
      if (ch in KAN_FIX) return KAN_FIX[ch];
      const cp = ch.codePointAt(0);
      return isKan(cp) ? String.fromCodePoint(cp - OFFSET) : ch;
    })
    .join("")
    .replace(/्(?=\s|$)/g, ""); // "रमेश्" → "रमेश"
}

// Any supported script → Devanagari, for sound matching.
export const toDevanagari = (s) => (hasKannada(s) ? kannadaToDev(s) : s || "");

// Native digits (०-९, ೦-೯) → 0-9.
export const asciiDigits = (s) =>
  (s || "").replace(/[०-९]/g, (d) => String(d.codePointAt(0) - 0x0966)).replace(/[೦-೯]/g, (d) => String(d.codePointAt(0) - 0x0ce6));
