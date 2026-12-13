// Offline / no-API parser for ledger commands in Hindi, Hinglish, English, Marathi and Kannada.
// Works on Devanagari, Kannada and Latin text (what speech recognisers and Wispr Flow output).
import { asciiDigits, hasKannada } from "./script.js";
import { getLang } from "./i18n.js";

const UNITS = {
  // Hindi / Hinglish
  ek: 1, एक: 1, do: 2, दो: 2, teen: 3, तीन: 3, char: 4, chaar: 4, चार: 4, paanch: 5, panch: 5, पांच: 5, पाँच: 5,
  chhe: 6, che: 6, chah: 6, छह: 6, छः: 6, छे: 6, saat: 7, सात: 7, aath: 8, आठ: 8, nau: 9, नौ: 9, das: 10, दस: 10,
  gyarah: 11, ग्यारह: 11, barah: 12, बारह: 12, terah: 13, तेरह: 13, chaudah: 14, चौदह: 14, pandrah: 15, पंद्रह: 15,
  solah: 16, सोलह: 16, satrah: 17, सत्रह: 17, atharah: 18, अठारह: 18, unnis: 19, उन्नीस: 19, bees: 20, बीस: 20,
  pachees: 25, पच्चीस: 25, tees: 30, तीस: 30, paintees: 35, पैंतीस: 35, chaalis: 40, chalis: 40, चालीस: 40,
  chhiyalis: 46, छियालीस: 46, pachaas: 50, pachas: 50, पचास: 50, pachpan: 55, पचपन: 55, saath: 60, साठ: 60,
  painsath: 65, पैंसठ: 65, sattar: 70, सत्तर: 70, pachattar: 75, पचहत्तर: 75, assi: 80, अस्सी: 80,
  pachaasi: 85, पचासी: 85, nabbe: 90, नब्बे: 90, pachanve: 95, पचानवे: 95, पंचानवे: 95,
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  // Marathi ("दोनशे" = 200 is one word)
  दोन: 2, पाच: 5, सहा: 6, नऊ: 9, दहा: 10, अकरा: 11, बारा: 12, तेरा: 13, चौदा: 14, पंधरा: 15, सोळा: 16, सतरा: 17,
  अठरा: 18, एकोणीस: 19, वीस: 20, पंचवीस: 25, पस्तीस: 35, चाळीस: 40, पंचेचाळीस: 45, पन्नास: 50, पंचावन्न: 55,
  पासष्ट: 65, पंचाहत्तर: 75, ऐंशी: 80, पंच्याऐंशी: 85, नव्वद: 90, पंच्याण्णव: 95, शंभर: 100, एकशे: 100,
  दोनशे: 200, तीनशे: 300, चारशे: 400, पाचशे: 500, सहाशे: 600, सातशे: 700, आठशे: 800, नऊशे: 900, दीडशे: 150, अडीचशे: 250,
  // Kannada ("ಇನ್ನೂರು" = 200, "ಇನ್ನೂರ" before another number)
  ಒಂದು: 1, ಎರಡು: 2, ಮೂರು: 3, ನಾಲ್ಕು: 4, ಐದು: 5, ಆರು: 6, ಏಳು: 7, ಎಂಟು: 8, ಒಂಬತ್ತು: 9, ಹತ್ತು: 10,
  ಹನ್ನೊಂದು: 11, ಹನ್ನೆರಡು: 12, ಹದಿನೈದು: 15, ಇಪ್ಪತ್ತು: 20, ಇಪ್ಪತ್ತೈದು: 25, ಮೂವತ್ತು: 30, ಮೂವತ್ತೈದು: 35,
  ನಲವತ್ತು: 40, ನಲವತ್ತೈದು: 45, ಐವತ್ತು: 50, ಐವತ್ತೈದು: 55, ಅರವತ್ತು: 60, ಅರವತ್ತೈದು: 65, ಎಪ್ಪತ್ತು: 70,
  ಎಪ್ಪತ್ತೈದು: 75, ಎಂಬತ್ತು: 80, ಎಂಬತ್ತೈದು: 85, ತೊಂಬತ್ತು: 90, ತೊಂಬತ್ತೈದು: 95,
  ನೂರು: 100, ನೂರ: 100, ಇನ್ನೂರು: 200, ಇನ್ನೂರ: 200, ಮುನ್ನೂರು: 300, ಮುನ್ನೂರ: 300, ನಾನೂರು: 400, ನಾನೂರ: 400,
  ಐನೂರು: 500, ಐನೂರ: 500, ಆರುನೂರು: 600, ಆರುನೂರ: 600, ಏಳುನೂರು: 700, ಏಳುನೂರ: 700, ಎಂಟುನೂರು: 800, ಎಂಟುನೂರ: 800,
  ಒಂಬೈನೂರು: 900, ಒಂಬೈನೂರ: 900,
};
const HUNDRED = new Set(["sau", "सौ", "hundred"]);
const THOUSAND = new Set(["hazaar", "hazar", "हज़ार", "हजार", "thousand", "ಸಾವಿರ", "ಸಾವಿರದ"]);
const FRACTION = { dedh: 1.5, डेढ़: 1.5, dhai: 2.5, dhaai: 2.5, ढाई: 2.5 };
const PLUS_QUARTER = new Set(["sawa", "सवा"]);
const PLUS_HALF = new Set(["saadhe", "sadhe", "साढ़े", "साढे"]);
const RUPEE = /^(rupaye|rupay|rupees?|rs\.?|₹|रुपये|रुपए|रुपया|रुपैये|रूपये|रुपयांचे|रुपयांची|ರೂಪಾಯಿ|ರೂಪಾಯಿಗಳು|ರೂ|ರೂಪಾಯಿಯ)$/i;
const UNIT_WORDS = /^(kilo|kg|किलो|gram|ग्राम|litre|liter|लीटर|लिटर|packet|पैकेट|पाकीट|dozen|दर्जन|डझन|piece|पीस|ಕಿಲೋ|ಕೆಜಿ|ಗ್ರಾಂ|ಲೀಟರ್|ಪ್ಯಾಕೆಟ್|ಡಜನ್)$/i;

// First match wins.
const INTENTS = [
  ["import_old", /(purana khata|purani|पुराना खाता|पुराने खाते|पुरानी कॉपी|old khata|old ledger|old notebook|old balance|जुने खाते|जुनी वही|ಹಳೆಯ ಖಾತೆ|ಹಳೆ ಖಾತೆ)/i],
  ["items_report", /(report|रिपोर्ट|अहवाल|ವರದಿ|((kya|क्या|काय|what|ಏನು)[\s-]*.*(bika|बिका|बिके|बिकी|sold|selling|विकले|विकलं|ಮಾರಾಟ))|(सबसे ज़्यादा|सबसे ज्यादा|sabse zyada|most|सर्वाधिक|ಹೆಚ್ಚು).*(सामान|saman|samaan|items?|माल|ಸಾಮಾನು))/i],
  ["show_calendar", /(calendar|कैलेंडर|कॅलेंडर|तारीख वार|date wise|ಕ್ಯಾಲೆಂಡರ್)/i],
  ["remind_all", /((^|\s)(sab|sabko|sabhi|सब|सबको|सभी|सगळ्यांना|सर्वांना|everyone|everybody|all|ಎಲ್ಲರಿಗೂ|ಎಲ್ಲರಿಗೆ)(\s|$).*(reminder|रिमाइंडर|alert|अलर्ट|message|मैसेज|whatsapp|व्हाट्सएप|व्हाट्सऐप|व्हॉट्सॲप|याद|आठवण|remind|ನೆನಪು|ವಾಟ್ಸಾಪ್))|((reminder|रिमाइंडर|alert|अलर्ट|reminders).*(sab|सब|everyone|all))/i],
  ["remind_one", /(reminder|रिमाइंडर|alert|अलर्ट|whatsapp|व्हाट्सएप|व्हाट्सऐप|व्हॉट्सॲप|message|मैसेज|याद दिला|yaad dila|आठवण|remind|ನೆನಪು|ವಾಟ್ಸಾಪ್)/i],
  ["today_total", /((aaj|आज|today|ಇಂದು|ಇವತ್ತು).*(kitna|कितना|किती|total|टोटल|how much|ಎಷ್ಟು))|((kitna|कितना|किती|total|how much|ಎಷ್ಟು).*(aaj|आज|today|ಇಂದು|ಇವತ್ತು))/i],
  ["balance_query", /((kitna|कितना|kitne|कितने|hisaab|हिसाब|किती|हिशोब|how much|ಎಷ್ಟು|ಲೆಕ್ಕ).*(baaki|baki|बाकी|बाक़ी|hai|है|आहे|owe|due|balance|ಬಾಕಿ|ಇದೆ))|((baaki|baki|बाकी|ಬಾಕಿ).*(kitna|कितना|किती|ಎಷ್ಟು))|(\b(owe|owes|balance)\b)/i],
  ["undo", /(galat|गलत|ग़लत|cancel|कैंसिल|hatao|हटाओ|undo|मिटाओ|काढा|काढून|delete|remove|ಅಳಿಸಿ|ಅಳಿಸು|ತೆಗೆ)/i],
  ["payment", /(diye|दिए|दिये|jama|जमा|mile|मिले|chukaye|चुकाए|paid|वापस|दिले|मिळाले|gave|received|returned|deposited|ಕೊಟ್ಟರು|ಕೊಟ್ಟಿದ್ದಾರೆ|ಕೊಟ್ಟನು|ಕೊಟ್ಟಳು|ಜಮೆ|ಬಂತು|ಪಾವತಿ)/i],
  ["credit", /(udhaar|udhar|उधार|likh|लिख|khate|खाते|लिहा|credit|on account|ಸಾಲ|ಬರೆ)/i],
];

function tokenize(text) {
  return asciiDigits(text)
    .replace(/[​-‍]/g, "")
    .replace(/₹\s*/g, " ₹ ")
    .replace(/(\d),(\d{3})/g, "$1$2") // 1,240 → 1240
    .replace(/(\d)(?=[^\d\s.,/:-])/g, "$1 ") // "240रुपये" → "240 रुपये"
    .replace(/([a-z])-([a-z])/gi, "$1 $2") // "ninety-five" → "ninety five"
    .replace(/,/g, " | ") // a comma ends a number: "not ninety-five, fifty"
    .replace(/[.!?।:;()"“”]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function numberAt(tokens, i) {
  // Reads a number phrase starting at tokens[i]. Returns { value, end } or null.
  let total = 0, cur = 0, j = i, modifier = null, seen = false;
  while (j < tokens.length) {
    const t = tokens[j].toLowerCase();
    if (/^\d+$/.test(t)) { cur += Number(t); seen = true; }
    else if (t in UNITS) { cur += UNITS[t]; seen = true; }
    else if (t in FRACTION) { cur += FRACTION[t]; seen = true; }
    else if (PLUS_QUARTER.has(t)) { modifier = 0.25; }
    else if (PLUS_HALF.has(t)) { modifier = 0.5; }
    else if (HUNDRED.has(t) && (seen || modifier)) { cur = ((cur || 1) + (modifier || 0)) * 100; modifier = null; total += cur; cur = 0; }
    else if (THOUSAND.has(t) && (seen || modifier)) { cur = ((total + cur) || 1) * 1000; total = 0; total += cur; cur = 0; }
    else break;
    j++;
  }
  if (!seen && j === i) return null;
  const value = total + cur;
  return value > 0 ? { value, end: j } : null;
}

export function parseAmounts(text) {
  const tokens = tokenize(text);
  const found = [];
  for (let i = 0; i < tokens.length; ) {
    const n = numberAt(tokens, i);
    if (!n) { i++; continue; }
    const next = tokens[n.end] || "";
    const prev = tokens[i - 1] || "";
    found.push({ value: n.value, rupee: RUPEE.test(next) || prev === "₹", unit: UNIT_WORDS.test(next) });
    i = n.end;
  }
  return found;
}

// ---------- names ----------
const LEAD_FILLER = /^(अरे|are|arre|haan|हां|हाँ|ok|ओके|अच्छा|bhai|भाई|hey|so|okay|ಸರಿ|ಹೇ|अहो)$/i;
// Words that end a leading name: numbers are checked separately.
const STOP = new Set([
  "उधार", "udhaar", "udhar", "जमा", "बाकी", "कितना", "कितने", "दिए", "दिले", "किती", "मिळाले", "आठवण", "व्हॉट्सॲप", "व्हॉट्सॲपवर", "हिशोब", "आहे", "रुपये",
  "ಸಾಲ", "ಕೊಟ್ಟರು", "ಜಮೆ", "ಬಾಕಿ", "ಎಷ್ಟು", "ನೆನಪು", "ವಾಟ್ಸಾಪ್", "ರೂಪಾಯಿ", "ಇದೆ", "ಕಳುಹಿಸಿ", "ಅವರು", "ಅವರಿಗೆ", "ಅವರ", "ಅವರಿಂದ", "ಲೆಕ್ಕ",
]);
// Case endings stuck to the last word of a name: रमेशला, रमेशचे, ರಮೇಶನಿಗೆ, ಪಿಂಕಿಗೆ.
const MR_SUFFIX = /(ंनी|ंना|च्या|कडून|कडे|ला|ना|ने|नं|नी|चे|चा|ची)$/;
// Strip a case ending only if a real name is left ("मीना" stays "मीना", "रमेशला" → "रमेश").
const stripMr = (w) => {
  const s = w.replace(MR_SUFFIX, "");
  return s.length >= 3 ? s : w;
};
const KN_SUFFIX = /(ನಿಗೆ|ಗೆ|ನಿಂದ|ಇಂದ|ರಿಂದ|ಅವರಿಗೆ|ಅವರ)$/;

function cleanName(words) {
  while (words.length && LEAD_FILLER.test(words[0])) words.shift();
  const name = words.filter((w) => !/\d/.test(w) && w !== "₹" && w !== "|").join(" ").trim();
  return name || null;
}

function leadingName(text, { genitive = false } = {}) {
  const tokens = tokenize(text);
  const words = [];
  let rest = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "|") {
      if (words.length) break;
      continue;
    }
    if (numberAt(tokens, i) || STOP.has(tokens[i]) || RUPEE.test(tokens[i])) break;
    words.push(tokens[i]);
    rest = i + 1;
    // a case ending marks the end of the name
    if (MR_SUFFIX.test(tokens[i]) || KN_SUFFIX.test(tokens[i])) break;
  }
  if (!words.length) return { name: null, rest: tokens.slice(rest) };
  let last = words[words.length - 1];
  if (hasKannada(last)) {
    last = last.replace(KN_SUFFIX, "");
    if (genitive && last.length > 3) last = last.replace(/ನ$/, "");
  } else last = stripMr(last);
  words[words.length - 1] = last;
  return { name: cleanName(words.filter(Boolean)), rest: tokens.slice(rest) };
}

const EN_PATTERNS = [
  /\b(?:does|do|is)\s+(.+?)\s+(?:owe|have|has|due)\b/i,
  /\b(?:credit|udhaar|rupees?|rs)\s+(?:to|for)\s+(.+?)(?:\s+(?:on credit|credit|for)\b|$)/i,
  /^(?:please\s+)?(?:send|remind)\s+(.+?)\s+(?:a\s+)?(?:whatsapp|reminder|alert|message)/i,
  /^(?:please\s+)?(?:send|remind)\s+(?:a\s+)?(?:whatsapp\s+)?(?:reminder|alert|message)\s+to\s+(.+)$/i,
  /^(.+?)'s\s+(?:balance|due|account|khata)/i,
  /^(.+?)\s+(?:paid|gave|has paid|returned|deposited)\b/i,
  /^(.+?)\s+(?:took|bought|has taken|picked up)\b(.*)$/i, // "Ramesh took 1 kg dal for 120" (items follow)
  /^(?:received|got)\s+.*?\bfrom\s+(.+)$/i,
  /\bbalance\s+(?:of|for)\s+(.+)$/i,
];

function hindiName(text) {
  // Case markers end the name ("... ke bete ko"), then possessives ("Ramesh ka kitna").
  const m = text.match(/^(.*?)\s+(को|ko|ने|ne|से|se)\s/i) || text.match(/^(.*?)\s+(का|ka|की|ki|के|ke)\s/i);
  const name = m && cleanName(tokenize(m[1]));
  return name ? { name, rest: text.slice(m.index + m[0].length) } : null;
}
function englishName(text) {
  for (const re of EN_PATTERNS) {
    const m = text.match(re);
    const name = m && cleanName(tokenize(m[1]).filter((w) => !/^(the|a|an|mr|mrs)$/i.test(w)));
    if (name) return { name, rest: m[2] || "" };
  }
  return null;
}

function extractName(text, intent) {
  const latin = /^[\x00-\x7F₹]*$/.test(text);
  // English sentences can hold Hinglish names ("does Pinky ki mummy owe"), so try English first there.
  const found = latin && getLang() === "en" ? englishName(text) || hindiName(text) : hindiName(text) || (latin ? englishName(text) : null);
  if (found) return found;
  const { name, rest } = leadingName(text, { genitive: intent === "balance_query" });
  return { name, rest: rest.join(" ") };
}

// "... ko do kilo cheeni, ek Parle-G, 95 rupaye udhaar" → ["do kilo cheeni", "ek Parle-G"]
const FILLER = /^(udhaar|udhar|उधार|likh|likho|लिख|लिखो|de|दे|diya|दिया|hai|है|karo|करो|khate|खाते|mein|में|डाल|डालो|liya|लिया|ले|गया|ko|को|ne|ने|ka|ki|ke|का|की|के|ला|ना|ಗೆ|लिहा|द्या|आहे|ಸಾಲ|ಬರೆ|ಬರೆಯಿರಿ|ಕೊಡಿ|credit|on|account|to|for|worth|of|the|a|an|took|bought)$/i;
// Splits the item part of a sentence into items with quantity, unit and price, and works
// out the total. "1 किलो दाल 120 रुपये, मैगी 15" → dal ₹120 + maggi ₹15, total 135.
// "दो किलो चीनी, पंचानवे रुपये" → one item, total 95 (so the item costs 95).
// "दाल और चावल 80 रुपये" → a price only at the very end is the total for everything.
const SKIP_WORDS = /^(kuch nahi|कुछ नहीं|nothing|none|skip|chhodo|छोड़ो|छोड़िए|रहने दो|nahi|nahin|नहीं|नही|नाही|काही नाही|ಏನೂ ಇಲ್ಲ|ಬೇಡ|no)$/i;
export const isSkip = (text) => SKIP_WORDS.test(String(text || "").trim().replace(/[.!?।]+$/, ""));

// Drops empty or junk items the AI sometimes returns ({ name: "" }, "udhaar", "50 rupaye"),
// so an amount-only entry still gets the "what did they take?" question.
export function cleanItems(items) {
  return (items || []).filter((i) => {
    const name = String(i?.name || "").trim();
    if (!name) return false;
    const words = tokenize(name).filter((w) => !FILLER.test(w) && !RUPEE.test(w) && w !== "₹" && !numberAt([w], 0));
    return words.length > 0;
  });
}

export function parseItems(rest) {
  if (!rest) return { items: [], total: null };
  const segs = tokenize(rest.replace(/\s(aur|और|or|and|आणि|ಮತ್ತು|plus|तथा)\s/gi, " | ")).join(" ").split("|");
  const parsed = [];
  for (const seg of segs) {
    const tokens = seg.split(/\s+/).filter(Boolean);
    let qty = null, unit = null, price = null, rupee = false;
    const words = [];
    for (let i = 0; i < tokens.length; i++) {
      const n = numberAt(tokens, i);
      if (n) {
        const next = tokens[n.end] || "";
        if (UNIT_WORDS.test(next)) { qty = n.value; unit = next; i = n.end; continue; } // "2 किलो"
        if (RUPEE.test(next) || tokens[i - 1] === "₹") { price = n.value; rupee = true; i = n.end; continue; }
        if (!words.length && qty == null) { qty = n.value; i = n.end - 1; continue; } // "2 मैगी"
        price = n.value; i = n.end - 1; continue; // "मैगी 15"
      }
      const w = tokens[i];
      if (w === "₹" || RUPEE.test(w) || FILLER.test(w)) continue;
      if (UNIT_WORDS.test(w) && !unit) { unit = w; continue; } // "1 मैगी पैकेट" → मैगी, packet
      words.push(w);
    }
    const name = words.join(" ").trim();
    if (!name && qty != null && price == null) { price = qty; qty = null; } // a bare number is money
    parsed.push({ name, qty, unit, price, rupee });
  }
  const items = parsed.filter((x) => x.name && !(x.name.toLowerCase() in UNITS)).slice(0, 8);
  const standalone = parsed.filter((x) => !x.name && x.price != null);
  let total = standalone.length ? (standalone.find((x) => x.rupee) || standalone[standalone.length - 1]).price : null;
  const priced = items.filter((x) => x.price != null);
  if (total != null) {
    if (items.length === 1 && !priced.length) items[0].price = total;
  } else if (priced.length && priced.length === items.length) {
    total = priced.reduce((a, x) => a + x.price, 0);
    if (items.length > 1 && priced.length === 1) { total = priced[0].price; priced[0].price = null; }
  } else if (priced.length === 1 && items[items.length - 1] === priced[0]) {
    total = priced[0].price; // "दाल और चावल 80 रुपये": the price at the end covers both
    priced[0].price = null;
  } else if (priced.length) {
    total = priced.reduce((a, x) => a + x.price, 0);
  }
  return {
    items: items.map(({ name, qty, unit, price }) => ({ name, qty: qty == null ? null : String(qty), unit: unit || null, price: price ?? null })),
    total,
  };
}

const CORRECTION = /(nahi|nahin|नहीं|नही|नाही|ಅಲ್ಲ|not|no)[\s,|]+\S+/i;

export function localParse(transcript) {
  const text = transcript.trim();
  let intent = "unknown";
  for (const [name, re] of INTENTS) {
    if (re.test(text)) { intent = name; break; }
  }
  const amounts = parseAmounts(text);
  // "pachanve nahi pachaas" / "not ninety-five, fifty" → edit last amount
  if (CORRECTION.test(text) && amounts.length >= 2 && intent !== "balance_query") intent = "edit_amount";
  const pick = amounts.find((a) => a.rupee) || [...amounts].reverse().find((a) => !a.unit) || null;
  let amount = pick ? pick.value : null;
  if (intent === "edit_amount") amount = amounts[amounts.length - 1].value;

  const needsName = ["credit", "payment", "balance_query", "remind_one", "unknown"].includes(intent);
  const { name, rest } = needsName ? extractName(text, intent) : { name: null, rest: "" };
  if (intent === "unknown" && amount && name) intent = "credit";
  const credit = intent === "credit" ? parseItems(rest) : { items: [], total: null };
  if (credit.total != null) amount = credit.total; // item prices decide the total

  return {
    intent,
    customer_name_spoken: ["credit", "payment", "balance_query", "remind_one"].includes(intent) ? name : null,
    matched_customer_id: null,
    items: credit.items,
    amount,
    confidence: pick?.rupee ? 0.85 : amount ? 0.6 : 0.3,
  };
}

// Old khata read aloud or from a photo: "रमेश पाँच सौ चालीस, पिंकी की मम्मी दो सौ तीस"
// → [{ name: "रमेश", amount: 540 }, { name: "पिंकी की मम्मी", amount: 230 }]
const LIST_LEAD = /^(aur|और|and|आणि|ಮತ್ತು|फिर|then|=|-|–|—|\||\d+[./-]\d+.*)$/i;
const LIST_TRAIL = /^(बाकी|baaki|baki|ಬಾಕಿ|due|udhaar|उधार|ಸಾಲ|का|के|की|ka|ke|ki|चे|ಅವರದು|ಅವರ|है|hai|आहे|ಇದೆ|=|-|–|—|\|)$/i;
function listName(words) {
  let a = 0;
  let b = words.length;
  while (a < b && LIST_LEAD.test(words[a])) a++;
  while (b > a && LIST_TRAIL.test(words[b - 1])) b--;
  const ws = words.slice(a, b).filter((w) => !/[/\d]/.test(w));
  if (ws.length) ws[ws.length - 1] = hasKannada(ws[ws.length - 1]) ? ws[ws.length - 1].replace(KN_SUFFIX, "") : stripMr(ws[ws.length - 1]);
  return cleanName(ws.filter(Boolean));
}
export function parseOpeningList(text) {
  const rows = [];
  for (const seg of asciiDigits(text).split(/[\n;]+|,(?!\d{3})/)) {
    const tokens = tokenize(seg);
    let words = [];
    for (let i = 0; i < tokens.length; ) {
      const n = numberAt(tokens, i);
      if (n) {
        const name = listName(words);
        // skip quantities like "2 kilo": only a number after a name counts
        if (name && !UNIT_WORDS.test(tokens[n.end] || "")) rows.push({ name, amount: Math.round(n.value) });
        words = [];
        i = n.end;
        while (i < tokens.length && (RUPEE.test(tokens[i]) || LIST_TRAIL.test(tokens[i]))) i++;
        continue;
      }
      if (!RUPEE.test(tokens[i])) words.push(tokens[i]);
      i++;
    }
  }
  return rows.filter((r) => r.amount > 0 && r.amount < 1000000);
}

// A name as the server's model returned it can still carry a case ending ("ರಮೇಶನಿಗೆ", "रमेशला").
export function baseName(name) {
  if (!name) return name;
  const ws = name.trim().split(/\s+/);
  const last = ws[ws.length - 1];
  if (hasKannada(last)) {
    const s = last.replace(KN_SUFFIX, "");
    ws[ws.length - 1] = s.length >= 2 ? s : last;
  } else if (getLang() === "mr") ws[ws.length - 1] = stripMr(last);
  return ws.join(" ");
}

// Pairs that speech recognition often confuses.
const CONFUSABLE = [[50, 55, 85], [40, 46], [60, 70], [15, 50], [13, 30], [14, 40], [16, 60]];
export function confusableAlternatives(amount) {
  for (const group of CONFUSABLE) {
    for (const g of group) {
      // match the base or base * 10^n (500 vs 550)
      for (const scale of [1, 10, 100]) {
        if (amount === g * scale) return group.filter((x) => x !== g).map((x) => x * scale);
      }
    }
  }
  return [];
}

// Whole-word match that also works for Indian scripts (\b does not: vowel signs aren't "word" characters).
const words = (alts) => new RegExp(`(?:^|[^\\p{L}\\p{M}])(?:${alts})(?=$|[^\\p{L}\\p{M}])`, "iu");
const YES = words(
  "haan|ha|han|haanji|हां|हाँ|हांजी|हाँजी|theek|thik|ठीक|sahi|सही|save|सेव|yes|yeah|yep|ok|okay|correct|right|ओके|बिल्कुल|जी|हो|होय|बरोबर|ಹೌದು|ಹೂಂ|ಹೂ|ಸರಿ|ಓಕೆ|ಆಯ್ತು",
);
const NO = words("nahi|nahin|नहीं|नही|नाही|नको|galat|गलत|चूक|cancel|कैंसिल|no|nope|wrong|mat|मत|ಇಲ್ಲ|ಬೇಡ|ತಪ್ಪು|ಅಲ್ಲ");
export const isYes = (text) => YES.test(text || "");
export const isNo = (text) => NO.test(text || "");
export const isNew = (text) => words("naya|नया|new|नवीन|ಹೊಸ|ಹೊಸಬರು").test(text || "");

// "nahi, Chinky ki mummy" / "naam galat hai, चिंकी की मम्मी का है" → "Chinky ki mummy" / "चिंकी की मम्मी".
// Returns null when the reply is not a name correction.
const LEAD = /^(nahi|nahin|नहीं|नही|नाही|na|ना|no|not|galat|गलत|ग़लत|naam|नाम|नाव|name|hai|है|is|it's|its|ye|यह|ये|wo|वो|are|अरे|arre|bhai|भाई|ji|जी|to|तो|ಇಲ್ಲ|ಅಲ್ಲ|ಹೆಸರು)$/i;
const TRAIL = /^(hai|है|tha|था|thi|थी|ka|का|ki|की|ke|के|naam|नाम|wala|वाला|wali|वाली|hoga|होगा|hogi|होगी|likho|लिखो|आहे|होते|is|was|ಅವರು|ಅವರದು|ದು)$/i;
export function nameCorrection(text) {
  if (parseAmounts(text).length) return null;
  const ws = text.replace(/[,.!?।]/g, " ").split(/\s+/).filter(Boolean);
  let a = 0;
  let b = ws.length;
  while (a < b && LEAD.test(ws[a])) a++;
  while (b > a && TRAIL.test(ws[b - 1])) b--;
  const name = ws.slice(a, b).join(" ");
  const strippedSomething = a > 0 || b < ws.length;
  // a bare "haan"/"theek hai" is not a name; a reply with a "no"/"naam" word or 2+ words is
  if (!name || name.length < 3 || isYes(name)) return null;
  if (!strippedSomething && ws.length < 2) return null;
  return name;
}
