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

// WhatsApp lines, e.g. "11 Dec · 1 किलो दाल ₹120, 1 मैगी ₹15 = ₹135".
// `fmt` gives { date(ts), rs(n), paid, opening, carried, more(n) } in the owner's language.
export function reminderLines(entries, customerId, fmt, max = 12) {
  const { rows, total } = outstanding(entries, customerId);
  if (!rows.length) return { lines: "", total };
  let shown = rows;
  let carried = 0;
  if (rows.length > max) {
    const hidden = rows.slice(0, rows.length - max);
    carried = hidden.reduce((s, e) => s + (e.type === "credit" ? e.amount : -e.amount), 0);
    shown = rows.slice(-max);
  }
  const lines = [];
  if (carried > 0) lines.push(`${fmt.carried}: ${fmt.rs(carried)}`);
  for (const e of shown) {
    const d = fmt.date(e.created_at);
    if (e.type === "payment") {
      lines.push(`${d} · ${fmt.paid} −${fmt.rs(e.amount)}`);
      continue;
    }
    if (e.opening) {
      lines.push(`${d} · ${fmt.opening} ${fmt.rs(e.amount)}`);
      continue;
    }
    const items = (e.items || []).map((i) => {
      const v = i.price != null ? ` ${fmt.rs(Number(i.price))}` : "";
      return itemLabel(i) + v;
    });
    lines.push(items.length ? `${d} · ${items.join(", ")} = ${fmt.rs(e.amount)}` : `${d} · ${fmt.credit} ${fmt.rs(e.amount)}`);
  }
  return { lines: lines.join("\n"), total };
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
