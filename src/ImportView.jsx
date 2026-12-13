// Bring the old paper khata in: read it aloud, or photograph a page.
// Either way the owner checks a list of "name · amount" before anything is saved.
import { useMemo, useRef, useState } from "react";
import { balanceOf, newId } from "./lib/store";
import { parseOpeningList } from "./lib/localParser";
import { matchCustomer } from "./lib/match";
import { listen, stopListening, getConfig, unlockAudio } from "./lib/voice";
import { t, nameOf, getLang } from "./lib/i18n.js";
import { Icon, rs } from "./screens";

// Photos are shrunk before upload: plenty for handwriting, and well under upload limits.
function shrink(file, max = 1800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.86);
      URL.revokeObjectURL(img.src);
      resolve({ url, base64: url.split(",")[1] });
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

async function askServer(body, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch("/api/khata", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, lang: getLang() }), signal: ctrl.signal });
    const j = await r.json().catch(() => ({}));
    if (r.status === 501) return { noKey: true };
    if (!r.ok) throw new Error(j.error || `khata ${r.status}`);
    return j;
  } finally {
    clearTimeout(timer);
  }
}

export function ImportView({ data, commit, setView, say }) {
  const [tab, setTab] = useState("voice");
  const [rows, setRows] = useState([]);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [level, setLevel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [ocr, setOcr] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);
  const galleryRef = useRef(null);

  const addRows = (found, line) =>
    setRows((list) => [...list, ...found.map((r) => ({ id: newId("r"), name: r.name, amount: r.amount, line: line || r.name }))]);

  // ---------- voice ----------
  async function onMic() {
    unlockAudio();
    if (listening) return stopListening();
    setError("");
    setListening(true);
    setHeard("");
    const { text, error: err } = await listen({ maxMs: 30000, long: true, onLevel: setLevel, onInterim: setHeard });
    setListening(false);
    setLevel(0);
    if (err || !text) {
      setError(t("notClear"));
      return say(t("notClear"));
    }
    setHeard(text);
    setBusy(true);
    let found = [];
    if (navigator.onLine && getConfig().parse) {
      try {
        const j = await askServer({ text }, 12000);
        if (!j.noKey) found = j.rows || [];
      } catch (e) {
        console.warn("khata (voice) falling back to on-device:", e.message);
      }
    }
    if (!found.length) found = parseOpeningList(text);
    setBusy(false);
    if (!found.length) {
      setError(t("importNone"));
      return say(t("importNone"));
    }
    addRows(found, text);
    say(t("importHeard", { n: found.length }));
  }

  // ---------- photo ----------
  async function onPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setOcr("");
    setBusy(true);
    try {
      const { url, base64 } = await shrink(file);
      setPhoto(url);
      const j = await askServer({ image: base64, mime: "image/jpeg" }, 75000);
      if (j.noKey) throw Object.assign(new Error("nokey"), { noKey: true });
      setOcr(j.text || "");
      const found = j.rows?.length ? j.rows : parseOpeningList(j.text || "");
      if (!found.length) throw new Error("empty");
      addRows(found, "📷");
      say(t("importHeard", { n: found.length }));
    } catch (err) {
      setError(err.noKey ? t("needKey") : t("readFailed"));
    } finally {
      setBusy(false);
    }
  }

  // ---------- review + save ----------
  const checked = useMemo(
    () =>
      rows.map((r) => {
        const m = matchCustomer(data.customers, r.name);
        return { ...r, match: m.sure ? m.match : null };
      }),
    [rows, data.customers],
  );
  const total = checked.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  function saveAll() {
    let customers = [...data.customers];
    const entries = [...data.entries];
    const now = Date.now();
    let n = 0;
    for (const r of checked) {
      const amount = Math.round(Number(r.amount));
      const name = r.name.trim();
      if (!name || !(amount > 0)) continue;
      let c = r.match && customers.find((x) => x.id === r.match.id);
      if (!c) {
        c = { id: newId("c"), display_name: name, name_hi: name, aliases: [name], phone: "" };
        customers = [...customers, c];
      }
      entries.push({ id: newId("e"), customer_id: c.id, type: "credit", opening: true, items: [{ name: t("openingItem"), qty: null, unit: null }], amount, transcript: `${t("openingItem")}: ${name} ${amount}`, created_at: now - (checked.length - n) });
      n++;
    }
    if (!n) return;
    commit({ ...data, customers, entries });
    say(t("importDone", { n }));
    setRows([]);
    setView({ name: "home" });
  }

  return (
    <main className="px-4 pb-6">
      <section className="khata-lines rounded-3xl p-5 pl-9 text-white shadow-xl shadow-ink/25">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-100/80">
          <Icon name="book" className="h-4 w-4" /> {t("importTitle")}
        </div>
        <p className="mt-1 text-[17px] leading-snug font-semibold">{t("importSub")}</p>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm" role="tablist">
        {[
          ["voice", "mic", t("importVoice")],
          ["photo", "camera", t("importPhoto")],
        ].map(([k, icon, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex items-center justify-center gap-2 rounded-xl py-2.5 font-bold transition ${tab === k ? "bg-ink text-white" : "text-stone-600"}`}>
            <Icon name={icon} className="h-5 w-5" /> {label}
          </button>
        ))}
      </div>

      {tab === "voice" ? (
        <section className="mt-3 rounded-3xl bg-white p-5 text-center shadow-sm">
          <div className="text-sm text-stone-500">{t("importVoiceHint")}</div>
          <div className="mt-1 text-[17px] font-bold text-stone-800">“{t("importVoiceExample")}”</div>
          <div className="relative mx-auto mt-5 flex h-[92px] w-[92px] items-center justify-center">
            {listening && <span className="pulse-ring absolute inset-0 rounded-full bg-saffron" />}
            <span className="absolute inset-0 rounded-full bg-saffron/25 transition-transform duration-75" style={{ transform: `scale(${1 + level * 0.4})` }} />
            <button onClick={onMic} disabled={busy} aria-label={t("tapToRead")} className={`relative flex h-[80px] w-[80px] items-center justify-center rounded-full text-white shadow-xl transition active:scale-95 disabled:opacity-60 ${listening ? "bg-red-600" : "bg-saffron"}`}>
              {listening ? <span className="h-6 w-6 rounded-md bg-white" /> : <Icon name="mic" className="h-9 w-9" />}
            </button>
          </div>
          <div className="mt-2 text-xs font-bold text-stone-500">{listening ? t("tapToStop") : busy ? t("thinking") : t("tapToRead")}</div>
          {heard && <div className="mt-3 rounded-2xl bg-stone-50 px-3 py-2 text-left text-sm text-stone-600">“{heard}”</div>}
        </section>
      ) : (
        <section className="mt-3 rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm leading-relaxed text-stone-600">{t("importPhotoHint")}</p>
          {/* Two inputs: "capture" opens the camera straight away; without it the phone shows its gallery / files. */}
          <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPhoto} className="hidden" />
          <input ref={galleryRef} type="file" accept="image/*" onChange={onPhoto} className="hidden" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-ink py-4 text-base font-extrabold text-white disabled:opacity-60">
              <Icon name="camera" className="h-6 w-6" /> {t("useCamera")}
            </button>
            <button onClick={() => galleryRef.current?.click()} disabled={busy} className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white py-4 text-base font-extrabold text-ink ring-2 ring-ink disabled:opacity-60">
              <Icon name="gallery" className="h-6 w-6" /> {t("uploadPhoto")}
            </button>
          </div>
          {photo && (
            <div className="relative mt-4 overflow-hidden rounded-2xl ring-1 ring-stone-200">
              <img src={photo} alt="" className="max-h-72 w-full object-cover" />
              {busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink/70 text-white">
                  <span className="spin h-9 w-9 rounded-full border-4 border-white/20 border-t-amber-300" />
                  <span className="text-sm font-bold">{t("reading")}</span>
                </div>
              )}
            </div>
          )}
          {ocr && (
            <details className="mt-3 rounded-2xl bg-stone-50 px-3 py-2 text-sm text-stone-600">
              <summary className="cursor-pointer font-semibold">{t("ocrText")}</summary>
              <pre className="mt-2 font-sans whitespace-pre-wrap">{ocr}</pre>
            </details>
          )}
        </section>
      )}

      {error && <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-200">{error}</div>}

      {checked.length > 0 && (
        <section className="mt-4">
          <div className="mb-2 flex items-baseline justify-between px-1">
            <span className="text-sm font-bold text-stone-500">{t("rowsFound", { n: checked.length, amt: rs(total) })}</span>
          </div>
          <ul className="khata-lines-light overflow-hidden rounded-3xl bg-white shadow-sm">
            {checked.map((r) => (
              <li key={r.id} className="flex items-center gap-2 border-b border-sky-100 py-2.5 pr-3 pl-[60px] last:border-0">
                <div className="min-w-0 flex-1">
                  <input
                    value={r.name}
                    onChange={(e) => setRows((list) => list.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))}
                    className="w-full rounded-lg bg-transparent px-1 text-[17px] font-bold text-stone-900 outline-none focus:bg-stone-50"
                  />
                  <div className={`px-1 text-xs font-semibold ${r.match ? "text-emerald-700" : "text-amber-700"}`}>
                    {r.match ? `${nameOf(r.match) === r.name.trim() ? "" : nameOf(r.match) + " · "}${t("existingNow", { amt: rs(balanceOf(data.entries, r.match.id)) })}` : `+ ${t("newBadge")}`}
                  </div>
                </div>
                <span className="text-stone-400">₹</span>
                <input
                  value={r.amount}
                  inputMode="numeric"
                  onChange={(e) => setRows((list) => list.map((x) => (x.id === r.id ? { ...x, amount: e.target.value.replace(/[^\d]/g, "") } : x)))}
                  className="tabular w-20 rounded-lg bg-stone-50 px-2 py-1 text-right text-lg font-extrabold outline-none focus:ring-2 focus:ring-ink/20"
                />
                <button onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))} aria-label={t("remove")} className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600">
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <button onClick={saveAll} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-lg font-extrabold text-white shadow-md shadow-emerald-600/30 active:scale-[0.99]">
            <Icon name="check" className="h-6 w-6" /> {t("addAll")} · {rs(total)}
          </button>
        </section>
      )}
    </main>
  );
}
