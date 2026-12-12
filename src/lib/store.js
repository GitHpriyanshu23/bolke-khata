// localStorage-backed ledger. Balance is derived from entries, never stored separately.
const KEY = "bolke-khata-v1";
const DAY = 86400000;

const SEED_CUSTOMERS = [
  { id: "c1", display_name: "शर्मा जी के बेटे", name_hi: "शर्मा जी के बेटे", aliases: ["Sharma ji ke bete", "sharma ji ka beta", "शर्मा जी का बेटा", "rohit sharma", "रोहित"], phone: "9826000001" },
  { id: "c2", display_name: "रमेश", name_hi: "रमेश", aliases: ["Ramesh", "ramesh bhaiya", "रमेश भैया", "रमेश भाई"], phone: "9826000002" },
  { id: "c3", display_name: "दूध वाले भैया", name_hi: "दूध वाले भैया", aliases: ["Doodh wale bhaiya", "doodh wala", "दूधवाले भैया", "दूध वाला", "गोपाल"], phone: "9826000003" },
  { id: "c4", display_name: "पिंकी की मम्मी", name_hi: "पिंकी की मम्मी", aliases: ["Pinky ki mummy", "pinky ki maa", "पिंकी की मां", "पिंकी की मम्मी जी"], phone: "9826000004" },
  { id: "c5", display_name: "वर्मा आंटी", name_hi: "वर्मा आंटी", aliases: ["Verma aunty", "verma ji", "वर्मा जी", "वर्मा आंटी जी"], phone: "9826000005" },
  { id: "c6", display_name: "गली वाले शर्मा जी", name_hi: "गली वाले शर्मा जी", aliases: ["Sharma ji (gali wale)", "sharma ji", "शर्मा जी", "gali wale sharma ji"], phone: "9826000006" },
  { id: "c7", display_name: "छोटू मैकेनिक", name_hi: "छोटू मैकेनिक", aliases: ["Chotu mechanic", "chotu", "छोटू", "मैकेनिक"], phone: "9826000007" },
  { id: "c8", display_name: "मास्टर जी", name_hi: "मास्टर जी", aliases: ["Master ji", "masterji", "मास्टरजी", "टीचर जी"], phone: "9826000008" },
];

const ITEMS = [
  ["चीनी", 2, "किलो", 90], ["आटा", 5, "किलो", 210], ["Parle-G", 2, "पैकेट", 20], ["दूध", 1, "लीटर", 66],
  ["तेल", 1, "लीटर", 160], ["चाय पत्ती", 250, "ग्राम", 75], ["साबुन", 2, "", 80], ["दाल", 1, "किलो", 140],
  ["चावल", 2, "किलो", 120], ["मैगी", 4, "पैकेट", 56], ["ब्रेड", 1, "", 45], ["अंडे", 6, "", 42],
];

function seed() {
  const now = Date.now();
  const entries = [];
  let n = 0;
  // deterministic pseudo-random so the demo looks the same every reset
  let s = 7;
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  SEED_CUSTOMERS.forEach((c, ci) => {
    // c7 (Chotu) hasn't paid in 30+ days → shows red
    const lastPayDay = ci === 6 ? 40 : Math.floor(rand() * 20);
    if (ci === 6) {
      entries.push({ id: `e${n++}`, customer_id: c.id, type: "payment", items: [], amount: 300, transcript: `${c.name_hi} ने 300 दिए`, created_at: now - 40 * DAY });
    }
    for (let d = 30; d >= 0; d--) {
      if (rand() < 0.28) {
        const [name, qty, unit, price] = ITEMS[Math.floor(rand() * ITEMS.length)];
        entries.push({
          id: `e${n++}`, customer_id: c.id, type: "credit",
          items: [{ name, qty: String(qty), unit }], amount: price,
          transcript: `${c.name_hi} को ${qty} ${unit} ${name} ${price} रुपये उधार`,
          created_at: now - d * DAY - Math.floor(rand() * 8) * 3600000,
        });
      }
      if (d === lastPayDay && ci !== 6) {
        entries.push({
          id: `e${n++}`, customer_id: c.id, type: "payment", items: [],
          amount: 100 * (1 + Math.floor(rand() * 4)),
          transcript: `${c.name_hi} ने पैसे दिए`, created_at: now - d * DAY,
        });
      }
    }
  });
  return {
    customers: SEED_CUSTOMERS,
    entries: entries.sort((a, b) => a.created_at - b.created_at),
    settings: { shop_name: "गुप्ता किराना स्टोर", upi_id: "guptakirana@upi", lang: "hi" },
  };
}

// Older saves showed demo names in English letters ("Ramesh"); show them in Hindi now.
// Only touches demo customers the owner hasn't renamed.
function upgrade(data) {
  for (const c of data.customers || []) {
    const seedC = SEED_CUSTOMERS.find((x) => x.id === c.id);
    const oldLatin = seedC?.aliases[0];
    if (seedC && c.display_name === oldLatin) {
      c.display_name = seedC.display_name;
      c.aliases = [...new Set([oldLatin, ...(c.aliases || [])])];
    }
  }
  if (data.settings?.shop_name === "Gupta Kirana Store") data.settings.shop_name = "गुप्ता किराना स्टोर";
  if (data.settings && !data.settings.lang) data.settings.lang = "hi";
  return data;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return upgrade(JSON.parse(raw));
  } catch {
    /* fall through to seed */
  }
  const data = seed();
  save(data);
  return data;
}

export function save(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function resetDemo() {
  const data = seed();
  save(data);
  return data;
}

export function balanceOf(entries, customerId) {
  return entries
    .filter((e) => e.customer_id === customerId)
    .reduce((sum, e) => sum + (e.type === "credit" ? e.amount : -e.amount), 0);
}

export function lastPaymentDays(entries, customerId) {
  const pays = entries.filter((e) => e.customer_id === customerId && e.type === "payment");
  const first = entries.find((e) => e.customer_id === customerId);
  const ref = pays.length ? pays[pays.length - 1].created_at : first?.created_at;
  return ref ? Math.max(0, Math.floor((Date.now() - ref) / DAY)) : 0;
}

export function usualAmount(entries, customerId) {
  const amounts = entries.filter((e) => e.customer_id === customerId && e.type === "credit" && !e.opening).map((e) => e.amount).sort((a, b) => a - b);
  return amounts.length ? amounts[Math.floor(amounts.length / 2)] : null;
}

// Today's entries, leaving out balances brought in from the old paper khata.
export function todaysEntries(entries) {
  return entries.filter((e) => !e.opening && isToday(e.created_at));
}

export function isToday(ts) {
  return new Date(ts).toDateString() === new Date().toDateString();
}

export function newId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
