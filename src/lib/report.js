// Item-level reports: what a customer still owes (for the WhatsApp reminder) and what
// went out on credit in a month (for the shopkeeper).
import { soundKey } from "./match.js";

const UNIT_ALIASES = {
  kg: "kilo", किलो: "kilo", kilo: "kilo", ಕಿಲೋ: "kilo", ಕೆಜಿ: "kilo",
  gram: "gram", ग्राम: "gram", ಗ್ರಾಂ: "gram",
  litre: "litre", liter: "litre", लीटर: "litre", लिटर: "litre", ಲೀಟರ್: "litre",
  packet: "packet", पैकेट: "packet", पाकीट: "packet", ಪ್ಯಾಕೆಟ್: "packet",
  dozen: "dozen", दर्जन: "dozen", डझन: "dozen", ಡಜನ್: "dozen",
  piece: "piece", पीस: "piece",
};
const unitKey = (u) => (u ? UNIT_ALIASES[String(u).toLowerCase()] || String(u).toLowerCase() : "");

export const itemLabel = (i) => [i.qty, i.unit, i.name].filter(Boolean).join(" ");

// An item's rupee value: its own price, or the whole entry when it is the only item.
export function itemValue(item, entry) {
  if (item.price != null) return Number(item.price);
  return entry.items?.length === 1 ? entry.amount : null;
}

// The customer's unpaid stretch: every entry since their balance was last zero or below.
// Returns { rows, total } where rows are oldest first.
export function outstanding(entries, customerId) {
  const mine = entries.filter((e) => e.customer_id === customerId).sort((a, b) => a.created_at - b.created_at);
  let bal = 0;
  let start = 0;
  mine.forEach((e, k) => {
    bal += e.type === "credit" ? e.amount : -e.amount;
    if (bal <= 0) start = k + 1;
  });
  const rows = mine.slice(start);
  return { rows, total: Math.max(0, bal) };
}

// WhatsApp statement as a monospace table (WhatsApp shows ```text``` in a fixed-width font).
// Columns: date (dd/mm) · amount (right-aligned) · items. The date and amount are plain digits,
// so they line up on every phone; the items go last because Hindi/Kannada letters don't
// have a fixed width even in a monospace font.
//   06/11    ₹20  2 पैकेट Parle-G
//   13/12   ₹120  1 किलो दाल
//            ₹15  1 मैगी
//   24/11  −₹200  जमा
// `fmt` gives { rs(n), paid, opening, carried, credit, colDate, colAmt, colItems, totalCredit, totalPaid } in the owner's language.
const graphemes = (s) => (typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].length : [...s].length);
const padStart = (s, n) => " ".repeat(Math.max(0, n - graphemes(s))) + s;
const padEnd = (s, n) => s + " ".repeat(Math.max(0, n - graphemes(s)));
const cut = (s, n) => (graphemes(s) > n ? [...new Intl.Segmenter().segment(s)].slice(0, n - 1).map((x) => x.segment).join("") + "…" : s);
const ddmm = (ts) => {
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export function reminderTable(entries, customerId, fmt, max = 12) {
  const { rows, total } = outstanding(entries, customerId);
  if (!rows.length) return { table: "", total };
  let shown = rows;
  let carried = 0;
  if (rows.length > max) {
    carried = rows.slice(0, rows.length - max).reduce((s, e) => s + (e.type === "credit" ? e.amount : -e.amount), 0);
    shown = rows.slice(-max);
  }
  const lines = []; // [date, amount, text]
  let credit = carried > 0 ? carried : 0;
  let paid = 0;
  if (carried > 0) lines.push(["", fmt.rs(carried), fmt.carried]);
  for (const e of shown) {
    const d = ddmm(e.created_at);
    if (e.type === "payment") {
      paid += e.amount;
      lines.push([d, "−" + fmt.rs(e.amount), fmt.paid]);
      continue;
    }
    credit += e.amount;
    const items = e.opening ? [] : e.items || [];
    if (!items.length) {
      lines.push([d, fmt.rs(e.amount), e.opening ? fmt.opening : fmt.credit]);
      continue;
    }
    const priced = items.filter((i) => i.price != null);
    const rest = items.filter((i) => i.price == null);
    const out = priced.map((i) => [fmt.rs(Number(i.price)), itemLabel(i)]);
    const left = e.amount - priced.reduce((a, i) => a + Number(i.price), 0);
    if (rest.length) out.push([left > 0 || !priced.length ? fmt.rs(priced.length ? left : e.amount) : "", rest.map(itemLabel).join(", ")]);
    out.forEach(([amt, text], k) => lines.push([k === 0 ? d : "", amt, text]));
  }
  const aw = Math.max(graphemes(fmt.colAmt), ...lines.map((l) => graphemes(l[1])), graphemes(fmt.rs(credit)) + 1);
  const row = (d, a, x) => `${padEnd(d, 5)} ${padStart(a, aw)}  ${cut(x, 22)}`.trimEnd();
  const width = 5 + 1 + aw + 2 + 14;
  const rule = "─".repeat(width);
  const table = [
    row(fmt.colDate, fmt.colAmt, fmt.colItems),
    rule,
    ...lines.map((l) => row(...l)),
    rule,
    row("", fmt.rs(credit), fmt.totalCredit),
    ...(paid ? [row("", "−" + fmt.rs(paid), fmt.totalPaid)] : []),
  ].join("\n");
  return { table: "```\n" + table + "\n```", total };
}

// Everything that went out on credit in one month, grouped by item (names that sound the
// same are one item, whatever the script or spelling).
export function monthItems(data, year, month) {
  const from = new Date(year, month, 1).getTime();
  const to = new Date(year, month + 1, 1).getTime();
  const credits = data.entries.filter((e) => e.type === "credit" && !e.opening && e.created_at >= from && e.created_at < to);
  const groups = new Map();
  const buyers = new Map();
  for (const e of credits) {
    buyers.set(e.customer_id, (buyers.get(e.customer_id) || 0) + e.amount);
    for (const i of e.items || []) {
      const bare = String(i.name).replace(/\s+(packet|पैकेट|पाकीट|ಪ್ಯಾಕೆಟ್|kilo|किलो|litre|लीटर)$/i, "");
      const key = soundKey(bare) || bare;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { key, names: {}, times: 0, amount: 0, priced: 0, qty: {}, buyers: new Set() }));
      g.names[bare] = (g.names[bare] || 0) + 1;
      g.times++;
      g.buyers.add(e.customer_id);
      const v = itemValue(i, e);
      if (v != null) {
        g.amount += v;
        g.priced++;
      }
      const q = parseFloat(i.qty);
      if (!Number.isNaN(q)) {
        const u = unitKey(i.unit);
        g.qty[u] = g.qty[u] || { n: 0, unit: i.unit || "" };
        g.qty[u].n += q;
      }
    }
  }
  const items = [...groups.values()]
    .map((g) => ({
      key: g.key,
      name: Object.entries(g.names).sort((a, b) => b[1] - a[1])[0][0], // most used spelling
      times: g.times,
      amount: g.amount,
      allPriced: g.priced === g.times,
      qty: Object.values(g.qty).map((q) => `${Math.round(q.n * 100) / 100}${q.unit ? " " + q.unit : ""}`),
      buyers: g.buyers.size,
    }))
    .sort((a, b) => b.times - a.times || b.amount - a.amount);
  const topBuyers = [...buyers.entries()]
    .map(([id, amount]) => ({ customer: data.customers.find((c) => c.id === id), amount }))
    .filter((b) => b.customer)
    .sort((a, b) => b.amount - a.amount);
  return {
    credit: credits.reduce((s, e) => s + e.amount, 0),
    entries: credits.length,
    items,
    topBuyers,
  };
}
