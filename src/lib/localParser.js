// Offline / no-API fallback parser for Hindi + Hinglish ledger commands.
// Handles Devanagari (what Chrome's hi-IN recogniser outputs) and Latin text.

const UNITS = {
  ek: 1, एक: 1, do: 2, दो: 2, teen: 3, तीन: 3, char: 4, chaar: 4, चार: 4, paanch: 5, panch: 5, पांच: 5, पाँच: 5,
  chhe: 6, che: 6, chah: 6, छह: 6, छः: 6, छे: 6, saat: 7, सात: 7, aath: 8, आठ: 8, nau: 9, नौ: 9, das: 10, दस: 10,
  gyarah: 11, ग्यारह: 11, barah: 12, बारह: 12, terah: 13, तेरह: 13, chaudah: 14, चौदह: 14, pandrah: 15, पंद्रह: 15,
  solah: 16, सोलह: 16, satrah: 17, सत्रह: 17, atharah: 18, अठारह: 18, unnis: 19, उन्नीस: 19, bees: 20, बीस: 20,
  pachees: 25, पच्चीस: 25, tees: 30, तीस: 30, paintees: 35, पैंतीस: 35, chaalis: 40, chalis: 40, चालीस: 40,
  chhiyalis: 46, छियालीस: 46, pachaas: 50, pachas: 50, पचास: 50, pachpan: 55, पचपन: 55, saath: 60, साठ: 60,
  painsath: 65, पैंसठ: 65, sattar: 70, सत्तर: 70, pachattar: 75, पचहत्तर: 75, assi: 80, अस्सी: 80,
  pachaasi: 85, पचासी: 85, nabbe: 90, नब्बे: 90, pachanve: 95, पचानवे: 95, पंचानवे: 95,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const HUNDRED = new Set(["sau", "सौ", "hundred"]);
const THOUSAND = new Set(["hazaar", "hazar", "हज़ार", "हजार", "thousand"]);
const FRACTION = { dedh: 1.5, डेढ़: 1.5, dhai: 2.5, dhaai: 2.5, ढाई: 2.5 };
const PLUS_QUARTER = new Set(["sawa", "सवा"]);
const PLUS_HALF = new Set(["saadhe", "sadhe", "साढ़े", "साढे"]);
const RUPEE = /^(rupaye|rupay|rupees?|rs\.?|₹|रुपये|रुपए|रुपया|रुपैये|रूपये)$/i;
const UNIT_WORDS = /^(kilo|kg|किलो|gram|ग्राम|litre|liter|लीटर|packet|पैकेट|dozen|दर्जन|piece|पीस)$/i;

const INTENTS = [
  ["show_calendar", /(calendar|कैलेंडर|कैलेंडर|तारीख वार|date wise)/i],
  ["remind_all", /((^|\s)(sab|sabko|sabhi|सब|सबको|सभी)(\s|$).*(reminder|रिमाइंडर|alert|अलर्ट|message|मैसेज|whatsapp|व्हाट्सएप|व्हाट्सऐप|याद))|((reminder|रिमाइंडर|alert|अलर्ट).*(sab|सब))/i],
  ["remind_one", /(reminder|रिमाइंडर|alert|अलर्ट|whatsapp|व्हाट्सएप|व्हाट्सऐप|message|मैसेज|याद दिला|yaad dila)/i],
  ["today_total", /(aaj|आज).*(kitna|कितना|total|टोटल)/i],
  ["balance_query", /(kitna|कितना|kitne|कितने|hisaab|हिसाब).*(baaki|baki|बाकी|बाक़ी|hai|है)/i],
  ["undo", /(galat|गलत|ग़लत|cancel|कैंसिल|hatao|हटाओ|undo|मिटाओ)/i],
  ["payment", /(diye|दिए|दिये|jama|जमा|mile|मिले|chukaye|चुकाए|paid|वापस)/i],
  ["credit", /(udhaar|udhar|उधार|likh|लिख|khate|खाते)/i],
];

function tokenize(text) {
  return text
    .replace(/₹\s*/g, " ₹ ")
    .replace(/[,.!?।]/g, " ")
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

function extractName(text) {
  // Prefer the case markers that end a name phrase ("... ke bete ko"), then possessives ("Ramesh ka kitna").
  const m = text.match(/^(.*?)\s+(को|ko|ने|ne|से|se)\s/i) || text.match(/^(.*?)\s+(का|ka|की|ki|के|ke)\s/i);
  let name = (m ? m[1] : "").trim();
  // "Ramesh ka kitna" → "Ramesh"; drop leading fillers
  name = name.replace(/^(अरे|are|haan|हां|हाँ|ok|ओके)\s+/i, "");
  return name || null;
}

// "... ko do kilo cheeni, ek Parle-G, 95 rupaye udhaar" → ["do kilo cheeni", "ek Parle-G"]
const FILLER = /^(udhaar|udhar|उधार|likh|likho|लिख|लिखो|de|दे|diya|दिया|hai|है|karo|करो|khate|खाते|mein|में|daal|डाल)$/i;
function extractItems(text, amount) {
  const m = text.match(/\s(को|ko)\s(.*)$/i);
  if (!m) return [];
  const tokens = tokenize(m[2].replace(/,/g, " | ").replace(/\s(aur|और|or)\s/gi, " | "));
  // drop the rupee amount phrase and trailing filler words
  const out = [];
  let cur = [];
  for (let i = 0; i < tokens.length; i++) {
    const n = numberAt(tokens, i);
    const isAmount = n && (RUPEE.test(tokens[n.end] || "") || (n.value === amount && !UNIT_WORDS.test(tokens[n.end] || "")));
    if (isAmount) {
      i = n.end; // skip number + "rupaye"
      if (cur.length) out.push(cur), (cur = []);
      continue;
    }
    if (tokens[i] === "|" || RUPEE.test(tokens[i]) || FILLER.test(tokens[i])) {
      if (cur.length) out.push(cur), (cur = []);
      continue;
    }
    cur.push(tokens[i]);
  }
  if (cur.length) out.push(cur);
  // split "do kilo cheeni ek Parle-G" at a number that starts a new item
  const items = [];
  for (const group of out) {
    let item = [];
    for (let i = 0; i < group.length; i++) {
      const n = numberAt(group, i);
      if (n && item.length && !UNIT_WORDS.test(group[i - 1] || "")) {
        items.push(item);
        item = [];
      }
      item.push(group[i]);
    }
    if (item.length) items.push(item);
  }
  return items
    .map((t) => t.join(" "))
    .filter((s) => s && !/^\d+$/.test(s) && !(s.toLowerCase() in UNITS))
    .slice(0, 6)
    .map((name) => ({ name, qty: null, unit: null }));
}

export function localParse(transcript) {
  const text = transcript.trim();
  let intent = "unknown";
  for (const [name, re] of INTENTS) {
    if (re.test(text)) { intent = name; break; }
  }
  const amounts = parseAmounts(text);
  // "pachanve nahi pachaas" → edit last amount
  if (/(nahi|नहीं|नही)\s+\S+/i.test(text) && amounts.length >= 2 && intent !== "balance_query") {
    intent = "edit_amount";
  }
  const pick = amounts.find((a) => a.rupee) || [...amounts].reverse().find((a) => !a.unit) || null;
  let amount = pick ? pick.value : null;
  if (intent === "edit_amount") amount = amounts[amounts.length - 1].value;
  if (intent === "unknown" && amount && extractName(text)) intent = "credit";

  return {
    intent,
    customer_name_spoken: ["credit", "payment", "balance_query", "remind_one"].includes(intent) ? extractName(text) : null,
    matched_customer_id: null,
    items: intent === "credit" ? extractItems(text, amount) : [],
    amount,
    confidence: pick?.rupee ? 0.85 : amount ? 0.6 : 0.3,
  };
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

export function isYes(text) {
  return /(haan|ha\b|han\b|हां|हाँ|हा\b|theek|thik|ठीक|sahi|सही|save|सेव|yes|ok|ओके|बिल्कुल|जी)/i.test(text);
}
export function isNo(text) {
  return /(nahi|nahin|नहीं|नही|galat|गलत|cancel|कैंसिल|no\b|mat)/i.test(text);
}

// Digit-by-digit read-back in Hindi for risky amounts: 120 → "एक, दो, शून्य"
const DIGIT_HI = ["शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ"];
export function digitsHindi(n) {
  return String(Math.round(n)).split("").map((d) => DIGIT_HI[Number(d)]).join(", ");
}

// "nahi, Chinky ki mummy" / "naam galat hai, चिंकी की मम्मी का है" → "Chinky ki mummy" / "चिंकी की मम्मी".
// Returns null when the reply is not a name correction.
const LEAD = /^(nahi|nahin|नहीं|नही|na|ना|galat|गलत|ग़लत|naam|नाम|hai|है|ye|यह|ये|wo|वो|are|अरे|arre|bhai|भाई|ji|जी|to|तो)$/i;
const TRAIL = /^(hai|है|tha|था|thi|थी|ka|का|ki|की|ke|के|naam|नाम|wala|वाला|wali|वाली|hoga|होगा|hogi|होगी|likho|लिखो)$/i;
export function nameCorrection(text) {
  if (parseAmounts(text).length) return null;
  const words = text.replace(/[,.!?।]/g, " ").split(/\s+/).filter(Boolean);
  let a = 0;
  let b = words.length;
  while (a < b && LEAD.test(words[a])) a++;
  while (b > a && TRAIL.test(words[b - 1])) b--;
  const name = words.slice(a, b).join(" ");
  const strippedSomething = a > 0 || b < words.length;
  // a bare "haan"/"theek hai" is not a name; a reply with a "no"/"naam" word or 2+ words is
  if (!name || name.length < 3 || isYes(name)) return null;
  if (!strippedSomething && words.length < 2) return null;
  return name;
}
