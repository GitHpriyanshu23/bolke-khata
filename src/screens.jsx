import { useMemo, useState } from "react";
import { LogoMark } from "./Logo.jsx";
import { balanceOf, lastPaymentDays } from "./lib/store";
import { speak, getConfig, hasHindiVoice } from "./lib/voice";

export const rs = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const itemText = (i) => [i.qty, i.unit, i.name].filter(Boolean).join(" ");

// ---------- icons ----------
const P = {
  mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0M12 18v3m-3 0h6",
  back: "M15 18l-6-6 6-6",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  sound: "M4 10v4h4l5 4V6L8 10H4Zm12.5-1.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
  mute: "M4 10v4h4l5 4V6L8 10H4Zm12 0 5 5m0-5-5 5",
  keyboard: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14m0 3h.01",
  play: "M8 5v14l11-7L8 5Z",
  wa: "M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5Z",
  check: "M5 12l5 5L20 7",
  x: "M6 6l12 12M18 6 6 18",
  send: "M4 12h16M14 6l6 6-6 6",
  calendar: "M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  book: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11M9 8h6",
};
export function Icon({ name, className = "h-5 w-5", fill = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name]} />
    </svg>
  );
}

const AVATAR = ["bg-amber-100 text-amber-800", "bg-sky-100 text-sky-800", "bg-violet-100 text-violet-800", "bg-rose-100 text-rose-800", "bg-teal-100 text-teal-800", "bg-lime-100 text-lime-800"];
export function Avatar({ c, size = "h-11 w-11 text-lg", overdue }) {
  const h = [...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-2xl font-bold ${size} ${overdue ? "bg-red-100 text-red-700" : AVATAR[h % AVATAR.length]}`}>
      {(c.name_hi || c.display_name).slice(0, 1)}
    </div>
  );
}

export function Header({ data, muted, setMuted, view, setView }) {
  const home = view.name === "home";
  return (
    <header className="sticky top-0 z-10 bg-paper/90 px-4 pt-4 pb-3 backdrop-blur">
      <div className="flex items-center gap-3">
        {home ? (
          <a href="#/" aria-label="होम पेज" className="shrink-0">
            <LogoMark size={44} className="drop-shadow-[0_6px_10px_rgba(11,61,46,0.25)]" />
          </a>
        ) : (
          <button onClick={() => setView({ name: "home" })} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-stone-700 shadow-sm" aria-label="वापस">
            <Icon name="back" className="h-6 w-6" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[22px] leading-none font-extrabold tracking-tight text-ink">बोलके खाता</div>
          <div className="mt-1 truncate text-sm text-stone-500">{data.settings.shop_name}</div>
        </div>
        <button onClick={() => setView({ name: "calendar" })} className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm ${view.name === "calendar" ? "bg-ink text-white" : "bg-white text-stone-700"}`} aria-label="कैलेंडर">
          <Icon name="calendar" />
        </button>
        <button onClick={() => setMuted(!muted)} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-stone-700 shadow-sm" aria-label={muted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}>
          <Icon name={muted ? "mute" : "sound"} />
        </button>
        <button onClick={() => setView({ name: "settings" })} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-stone-700 shadow-sm" aria-label="सेटिंग">
          <Icon name="gear" />
        </button>
      </div>
    </header>
  );
}

export function Home({ data, stats, rows, setView }) {
  const [filter, setFilter] = useState("due");
  const shown = rows.filter((r) => (filter === "all" ? true : filter === "due" ? r.bal > 0 : r.bal > 0 && r.days > 30));
  const overdueCount = rows.filter((r) => r.bal > 0 && r.days > 30).length;
  return (
    <main className="px-4">
      <section className="khata-lines relative overflow-hidden rounded-3xl p-5 pl-9 text-white shadow-xl shadow-ink/25">
        <div className="text-sm font-medium text-emerald-100/80">कुल बाकी · {rows.filter((r) => r.bal > 0).length} ग्राहक</div>
        <div className="tabular mt-0.5 text-[44px] leading-tight font-extrabold">{rs(stats.total)}</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/10 px-3 py-2">
            <div className="text-xs text-emerald-100/80">आज उधार गया</div>
            <div className="tabular text-xl font-bold text-amber-300">↑ {rs(stats.given)}</div>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2">
            <div className="text-xs text-emerald-100/80">आज जमा हुआ</div>
            <div className="tabular text-xl font-bold text-emerald-300">↓ {rs(stats.got)}</div>
          </div>
        </div>
      </section>

      {overdueCount > 0 && (
        <button onClick={() => setView({ name: "reminders" })} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-left">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white">
            <Icon name="wa" className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-red-800">{overdueCount} ग्राहक 30 दिन से ज़्यादा बाकी</span>
            <span className="block text-sm text-red-700/80">बोलिए “सबको रिमाइंडर भेजो”</span>
          </span>
          <span className="text-red-700">›</span>
        </button>
      )}

      <div className="mt-5 mb-2 flex items-center gap-2">
        {[
          ["due", "बाकी वाले"],
          ["late", "30+ दिन"],
          ["all", "सभी"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${filter === k ? "bg-ink text-white" : "bg-white text-stone-600 shadow-sm"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {shown.map(({ c, bal, days }) => {
          const overdue = bal > 0 && days > 30;
          return (
            <li key={c.id}>
              <button onClick={() => setView({ name: "customer", id: c.id })} className="flex w-full items-center gap-3 rounded-2xl bg-white px-3 py-3 text-left shadow-sm transition active:scale-[0.99]">
                <Avatar c={c} overdue={overdue} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-bold text-stone-900">{c.display_name}</div>
                  {overdue ? (
                    <span className="mt-0.5 inline-block rounded-md bg-red-100 px-1.5 text-xs font-bold text-red-700">{days} दिन से पैसा नहीं आया</span>
                  ) : (
                    <div className="text-sm text-stone-500">आखिरी जमा {days === 0 ? "आज" : `${days} दिन पहले`}</div>
                  )}
                </div>
                <div className="text-right">
                  <div className={`tabular text-xl font-extrabold ${overdue ? "text-red-600" : bal > 0 ? "text-stone-900" : "text-emerald-700"}`}>{rs(bal)}</div>
                  <div className="text-[11px] text-stone-400">{bal > 0 ? "बाकी" : "हिसाब साफ़"}</div>
                </div>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="py-8 text-center text-stone-400">यहां कोई नहीं</li>}
      </ul>
    </main>
  );
}

export function CustomerView({ data, id, markSent, commit }) {
  const [phone, setPhone] = useState("");
  const c = data.customers.find((x) => x.id === id);
  if (!c) return null;
  const bal = balanceOf(data.entries, id);
  const days = lastPaymentDays(data.entries, id);
  const list = data.entries.filter((e) => e.customer_id === id).slice().reverse();
  return (
    <main className="px-4">
      <section className="khata-lines rounded-3xl p-5 pl-9 text-white shadow-xl shadow-ink/25">
        <div className="flex items-center gap-3">
          <Avatar c={c} size="h-12 w-12 text-xl" />
          <div className="min-w-0">
            <div className="truncate text-2xl font-extrabold">{c.display_name}</div>
            <div className="text-sm text-emerald-100/80">{c.phone ? `+91 ${c.phone}` : "नंबर नहीं है"} · आखिरी जमा {days} दिन पहले</div>
          </div>
        </div>
        <div className="mt-4 text-sm text-emerald-100/80">कुल बाकी</div>
        <div className="tabular text-[44px] leading-tight font-extrabold">{rs(bal)}</div>
        {bal > 0 && c.phone && (
          <a
            href={waLink(data, c, bal)}
            target="_blank"
            rel="noreferrer"
            onClick={() => markSent(c.id)}
            className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-[#25d366] py-3 font-bold text-[#073b20]"
          >
            <Icon name="wa" /> {sentToday(data, c.id) ? "आज भेजा ✓ · फिर से भेजो" : "WhatsApp पर याद दिलाओ"}
          </a>
        )}
      </section>

      {(
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const digits = phone.replace(/\D/g, "").slice(-10);
            if (digits.length !== 10) return;
            commit({ ...data, customers: data.customers.map((x) => (x.id === c.id ? { ...x, phone: digits } : x)) });
            setPhone("");
          }}
          className="mt-3 flex gap-2 rounded-2xl bg-white p-3 shadow-sm"
        >
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="numeric"
            placeholder={c.phone ? "नंबर बदलें (10 अंक)" : "WhatsApp नंबर (10 अंक)"}
            className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-lg"
          />
          <button className="rounded-xl bg-ink px-4 font-bold text-white">{c.phone ? "बदलें" : "जोड़ें"}</button>
        </form>
      )}

      <h2 className="mt-5 mb-2 px-1 text-sm font-bold tracking-wide text-stone-500">खाते की एंट्री</h2>
      <ul className="khata-lines-light overflow-hidden rounded-3xl bg-white shadow-sm">
        {list.map((e) => (
          <li key={e.id} className="flex gap-3 border-b border-sky-100 py-3 pr-4 pl-3 last:border-0">
            <div className="w-10 shrink-0 text-center leading-tight">
              <div className="text-lg font-bold text-stone-800">{new Date(e.created_at).getDate()}</div>
              <div className="text-[11px] text-stone-400">{new Date(e.created_at).toLocaleDateString("hi-IN", { month: "short" })}</div>
            </div>
            <div className="min-w-0 flex-1 pl-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className={`text-sm font-bold ${e.type === "credit" ? "text-amber-700" : "text-emerald-700"}`}>{e.type === "credit" ? "उधार" : "जमा"}</span>
                <span className={`tabular text-lg font-extrabold ${e.type === "credit" ? "text-stone-900" : "text-emerald-700"}`}>
                  {e.type === "credit" ? "+" : "−"}
                  {rs(e.amount)}
                </span>
              </div>
              {e.items?.length > 0 && <div className="text-[15px] text-stone-700">{e.items.map(itemText).join(", ")}</div>}
              <div className="mt-0.5 truncate text-xs text-stone-400">🎙 {e.transcript}</div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

export function reminderText(data, c, bal) {
  const { shop_name, upi_id } = data.settings;
  const recent = data.entries
    .filter((e) => e.customer_id === c.id && e.type === "credit")
    .slice(-3)
    .flatMap((e) => (e.items?.length ? e.items.map((i) => i.name) : [rs(e.amount)]));
  const upi = `upi://pay?pa=${encodeURIComponent(upi_id)}&pn=${encodeURIComponent(shop_name)}&am=${bal}&cu=INR`;
  return `नमस्ते ${c.display_name} जी 🙏\n${shop_name} में आपका ${rs(bal)} बाकी है।\nपिछला सामान: ${recent.join(", ")}\nUPI से भेजें: ${upi_id}\n${upi}\nधन्यवाद!`;
}

export function reminderSpoken(data, c, bal) {
  return `नमस्ते ${c.name_hi || c.display_name} जी। ${data.settings.shop_name} में आपका ${Math.round(bal)} रुपये बाकी है। जब सुविधा हो, UPI से भेज दीजिए। धन्यवाद।`;
}

export function waLink(data, c, bal) {
  return `https://wa.me/91${c.phone}?text=${encodeURIComponent(reminderText(data, c, bal))}`;
}

export function sentToday(data, id) {
  const t = data.sent?.[id];
  return t && new Date(t).toDateString() === new Date().toDateString();
}

export function Reminders({ data, rows, muted, markSent }) {
  const [playing, setPlaying] = useState(null);
  const due = rows.filter((r) => r.bal > 0);
  const sendable = due.filter((r) => r.c.phone);
  const pending = sendable.filter((r) => !sentToday(data, r.c.id));
  const next = pending[0];
  const doneCount = sendable.length - pending.length;
  const play = async (c, bal) => {
    setPlaying(c.id);
    await speak(reminderSpoken(data, c, bal), { muted });
    setPlaying(null);
  };
  return (
    <main className="px-4">
      <section className="rounded-3xl bg-[#e7f8ee] p-5">
        <div className="flex items-baseline justify-between">
          <div className="text-sm font-semibold text-emerald-800">सबको WhatsApp अलर्ट</div>
          <div className="text-sm font-bold text-emerald-800">
            {doneCount}/{sendable.length} भेजे
          </div>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-900/10">
          <div className="h-full rounded-full bg-[#25d366] transition-all" style={{ width: `${sendable.length ? (doneCount / sendable.length) * 100 : 0}%` }} />
        </div>
        {next ? (
          <a
            href={waLink(data, next.c, next.bal)}
            target="_blank"
            rel="noreferrer"
            onClick={() => markSent(next.c.id)}
            className="mt-4 flex items-center gap-3 rounded-2xl bg-[#25d366] p-3 text-[#073b20] shadow-md shadow-emerald-700/20 active:scale-[0.98]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/40">
              <Icon name="wa" className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block text-xs font-bold opacity-70">
                अगला ({doneCount + 1}/{sendable.length})
              </span>
              <span className="block text-lg leading-tight font-extrabold">
                {next.c.display_name} को भेजो · {rs(next.bal)}
              </span>
            </span>
            <Icon name="send" className="h-6 w-6" />
          </a>
        ) : (
          <div className="mt-4 rounded-2xl bg-white/70 p-3 text-center font-bold text-emerald-800">✓ आज सबको भेज दिया</div>
        )}
        <div className="mt-2 text-xs text-emerald-900/60">हर बार WhatsApp में मैसेज और UPI लिंक तैयार मिलेगा, बस Send दबाइए और वापस आइए।</div>
      </section>

      <ul className="mt-3 space-y-2">
        {due.map(({ c, bal, days }) => {
          const sent = sentToday(data, c.id);
          return (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
              <Avatar c={c} overdue={days > 30} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{c.display_name}</div>
                <div className={`tabular text-sm font-bold ${days > 30 ? "text-red-600" : "text-stone-600"}`}>
                  {rs(bal)} {days > 30 && <span className="font-medium">· {days} दिन</span>}
                </div>
              </div>
              <button
                onClick={() => play(c, bal)}
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${playing === c.id ? "bg-ink text-white" : "bg-stone-100 text-stone-700"}`}
                aria-label="वॉइस नोट सुनें"
              >
                <Icon name="play" className="h-4 w-4" fill />
              </button>
              {c.phone ? (
                <a
                  href={waLink(data, c, bal)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markSent(c.id)}
                  className={`flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold ${sent ? "bg-stone-200 text-stone-500" : "bg-[#25d366] text-[#073b20]"}`}
                >
                  {sent ? (
                    <>
                      <Icon name="check" className="h-4 w-4" /> भेजा
                    </>
                  ) : (
                    "भेजो"
                  )}
                </a>
              ) : (
                <span className="text-xs text-stone-400">नंबर नहीं</span>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}

const WEEKDAYS = ["र", "सो", "मं", "बु", "गु", "शु", "श"];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function CalendarView({ data, setView }) {
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(dayKey(today));

  const byDay = useMemo(() => {
    const m = {};
    for (const e of data.entries) {
      const k = dayKey(new Date(e.created_at));
      m[k] ??= { credit: 0, payment: 0, entries: [] };
      m[k][e.type] += e.amount;
      m[k].entries.push(e);
    }
    return m;
  }, [data]);

  const first = month.getDay();
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const monthDays = cells.filter(Boolean).map((d) => byDay[dayKey(d)]).filter(Boolean);
  const monthCredit = monthDays.reduce((s, d) => s + d.credit, 0);
  const monthPay = monthDays.reduce((s, d) => s + d.payment, 0);
  const max = Math.max(1, ...monthDays.map((d) => d.credit));
  const sel = byDay[selected];
  const selDate = (() => {
    const [y, mo, d] = selected.split("-").map(Number);
    return new Date(y, mo, d);
  })();
  const name = (id) => data.customers.find((c) => c.id === id)?.display_name || "—";

  return (
    <main className="px-4">
      <section className="rounded-3xl bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100" aria-label="पिछला महीना">
            <Icon name="back" />
          </button>
          <div className="text-center">
            <div className="text-lg font-extrabold text-ink">{month.toLocaleDateString("hi-IN", { month: "long", year: "numeric" })}</div>
            <div className="text-xs font-semibold">
              <span className="text-amber-700">उधार {rs(monthCredit)}</span> · <span className="text-emerald-700">जमा {rs(monthPay)}</span>
            </div>
          </div>
          <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="flex h-10 w-10 rotate-180 items-center justify-center rounded-xl bg-stone-100" aria-label="अगला महीना">
            <Icon name="back" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-bold text-stone-400">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={`b${i}`} />;
            const k = dayKey(d);
            const info = byDay[k];
            const isSel = k === selected;
            const isToday = k === dayKey(today);
            const heat = info ? 0.12 + 0.55 * (info.credit / max) : 0;
            return (
              <button
                key={k}
                onClick={() => setSelected(k)}
                className={`flex aspect-[4/5] flex-col items-center justify-start rounded-xl pt-1 transition ${isSel ? "ring-2 ring-ink" : ""}`}
                style={{ background: info?.credit ? `rgba(245, 158, 11, ${heat})` : isToday ? "#f5f1ea" : "transparent" }}
              >
                <span className={`text-sm font-bold ${isToday ? "rounded-full bg-ink px-1.5 text-white" : "text-stone-700"}`}>{d.getDate()}</span>
                {info?.credit > 0 && <span className="tabular mt-0.5 text-[10px] leading-none font-extrabold text-amber-950">{info.credit >= 1000 ? `${(info.credit / 1000).toFixed(1)}k` : info.credit}</span>}
                {info?.payment > 0 && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-emerald-600" />}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[11px] text-stone-500">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400/70" /> उधार (जितना गहरा, उतना ज़्यादा)
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> जमा
          </span>
        </div>
      </section>

      <section className="mt-3 rounded-3xl bg-white p-4 shadow-sm">
        <div className="text-lg font-extrabold">{selDate.toLocaleDateString("hi-IN", { day: "numeric", month: "long", weekday: "long" })}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-amber-50 px-3 py-2">
            <div className="text-xs text-amber-800">उधार गया</div>
            <div className="tabular text-xl font-extrabold text-amber-700">{rs(sel?.credit || 0)}</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 px-3 py-2">
            <div className="text-xs text-emerald-800">जमा हुआ</div>
            <div className="tabular text-xl font-extrabold text-emerald-700">{rs(sel?.payment || 0)}</div>
          </div>
        </div>
        <ul className="mt-3 divide-y divide-stone-100">
          {(sel?.entries || []).map((e) => (
            <li key={e.id}>
              <button onClick={() => setView({ name: "customer", id: e.customer_id })} className="flex w-full items-center gap-3 py-2 text-left">
                <span className={`w-12 rounded-md py-0.5 text-center text-xs font-bold ${e.type === "credit" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                  {e.type === "credit" ? "उधार" : "जमा"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{name(e.customer_id)}</span>
                  {e.items?.length > 0 && <span className="block truncate text-xs text-stone-500">{e.items.map(itemText).join(", ")}</span>}
                </span>
                <span className="tabular font-extrabold">{rs(e.amount)}</span>
              </button>
            </li>
          ))}
          {!sel && <li className="py-6 text-center text-stone-400">इस दिन कोई एंट्री नहीं</li>}
        </ul>
      </section>
    </main>
  );
}

export function Settings({ data, commit, onReset }) {
  const s = data.settings;
  const set = (k) => (e) => commit({ ...data, settings: { ...s, [k]: e.target.value } });
  const cfg = getConfig();
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const rowsInfo = [
    ["आवाज़ पहचान (सुनना)", cfg.stt === "wispr" ? "Wispr Flow API" : cfg.stt === "sarvam" ? "Sarvam Saaras" : SR ? "Chrome (hi-IN)" : "❌ उपलब्ध नहीं — Chrome खोलें"],
    ["बोलना", cfg.tts === "sarvam" ? "Sarvam Bulbul (हिंदी)" : hasHindiVoice() ? "ब्राउज़र हिंदी आवाज़" : "⚠️ हिंदी आवाज़ नहीं — Sarvam key डालें"],
    ["समझना", cfg.parse === "claude" ? "Claude AI" : cfg.parse === "sarvam" ? "Sarvam AI" : "ऑन-डिवाइस पार्सर (बिना इंटरनेट)"],
  ];
  return (
    <main className="space-y-4 px-4">
      <div className="space-y-3 rounded-3xl bg-white p-4 shadow-sm">
        <label className="block">
          <span className="text-sm font-semibold text-stone-500">दुकान का नाम</span>
          <input value={s.shop_name} onChange={set("shop_name")} className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-3 text-lg" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-stone-500">UPI ID (रिमाइंडर में जाएगा)</span>
          <input value={s.upi_id} onChange={set("upi_id")} className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-3 text-lg" />
        </label>
      </div>
      <div className="rounded-3xl bg-white p-4 shadow-sm">
        <div className="mb-2 text-sm font-semibold text-stone-500">आवाज़ सिस्टम</div>
        {rowsInfo.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-stone-100 py-2 last:border-0">
            <span className="text-stone-600">{k}</span>
            <span className="text-right font-semibold">{v}</span>
          </div>
        ))}
      </div>
      <button onClick={onReset} className="w-full rounded-2xl bg-white py-3 font-bold text-red-600 shadow-sm">
        डेमो डेटा रीसेट करें
      </button>
    </main>
  );
}

export const EXAMPLES = [
  ["उधार", "शर्मा जी के बेटे को दो किलो चीनी, 95 रुपये उधार"],
  ["जमा", "रमेश ने दो सौ दिए"],
  ["हिसाब", "रमेश का कितना बाकी है?"],
  ["आज का", "आज कितना उधार गया?"],
  ["सुधार", "पचानवे नहीं, पचास"],
  ["हटाना", "पिछला हटाओ"],
  ["अलर्ट", "रमेश को व्हाट्सएप पर अलर्ट भेजो"],
  ["सबको", "सबको व्हाट्सएप पर अलर्ट भेजो"],
  ["कैलेंडर", "कैलेंडर दिखाओ"],
];
