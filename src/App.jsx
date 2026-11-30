import { useEffect, useMemo, useRef, useState } from "react";
import { load, save, resetDemo, balanceOf, lastPaymentDays, usualAmount, isToday, newId } from "./lib/store";
import { parseAmounts, confusableAlternatives, isYes, isNo, digitsHindi, nameCorrection } from "./lib/localParser";
import { matchCustomer, isSureMatch } from "./lib/match";
import { listen, stopListening, speak, stopSpeaking, ting, canHear, micErrorMessage, configReady, unlockAudio } from "./lib/voice";
import { parse } from "./lib/api";
import { Header, Home, CustomerView, Reminders, CalendarView, Settings, Icon, Avatar, EXAMPLES, rs, itemText, waLink } from "./screens";

const hi = (c) => c?.name_hi || c?.display_name || "";

export default function App() {
  const [data, setData] = useState(load);
  const dataRef = useRef(data);
  const commit = (next) => {
    dataRef.current = next;
    save(next);
    setData(next);
  };

  const [view, setView] = useState({ name: "home" });
  const [phase, setPhase] = useState("idle"); // idle | listening | thinking | speaking | confirm
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [level, setLevel] = useState(0);
  const [card, setCard] = useState(null);
  const [choice, setChoice] = useState(null);
  const [toast, setToast] = useState(null);
  const [muted, setMuted] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [typed, setTyped] = useState("");
  const [waPrompt, setWaPrompt] = useState(null); // shown when the browser blocks opening WhatsApp
  const [, setReady] = useState(false);

  const busy = useRef(false);
  const voiceMode = useRef(true);
  const choiceResolver = useRef(null);
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    configReady.then(() => setReady(true));
  }, []);

  // ---------- speech helpers ----------
  async function say(text) {
    setReply(text);
    setPhase((p) => (p === "confirm" ? p : "speaking"));
    await speak(text, { muted: mutedRef.current });
  }

  async function hear(maxMs = 9000) {
    setPhase((p) => (p === "confirm" ? p : "listening"));
    setHeard("");
    const r = await listen({ maxMs, onLevel: setLevel, onInterim: setHeard });
    setLevel(0);
    if (r.text) setHeard(r.text);
    return r;
  }

  // Buttons + optional voice answer. Resolves with the picked value, or "timeout" on silence.
  function waitChoice(prompt, options, { listenMs = 0, matchVoice } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        choiceResolver.current = null;
        setChoice(null);
        stopListening();
        resolve(v);
      };
      choiceResolver.current = finish;
      setChoice({ prompt, options });
      if (listenMs && voiceMode.current && canHear()) {
        hear(listenMs).then(({ text, error }) => {
          if (done || error) return; // mic problem: wait for a tap
          const v = text ? matchVoice?.(text) : undefined;
          if (v !== undefined) finish(v);
          else if (!text) finish("timeout");
        });
      }
    });
  }

  // ---------- entry points ----------
  async function onMic() {
    unlockAudio(); // synchronous, inside the tap
    if (busy.current) {
      stopListening();
      stopSpeaking();
      return;
    }
    busy.current = true;
    voiceMode.current = true;
    setReply("");
    setCard(null);
    try {
      if (!canHear()) {
        await say(micErrorMessage("unsupported"));
        setShowKeyboard(true);
        return;
      }
      const { text, durationMs, error } = await hear(9000);
      if (error) {
        await say(micErrorMessage(error));
        if (error !== "busy") setShowKeyboard(true);
        return;
      }
      if (!text || (durationMs && durationMs < 800 && text.length < 4)) {
        await say("आवाज़ साफ़ नहीं आई, फिर से बोलिए।");
        return;
      }
      await handle(text);
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  }

  async function runTyped(text) {
    if (!text.trim() || busy.current) return;
    busy.current = true;
    voiceMode.current = false;
    setReply("");
    setCard(null);
    setHeard(text);
    try {
      await handle(text);
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  }

  // ---------- intent handling ----------
  async function handle(text) {
    setHeard(text);
    setPhase("thinking");
    const d = dataRef.current;
    const p = await parse(text, d.customers);
    setPhase("speaking");

    switch (p.intent) {
      case "credit":
      case "payment":
        return addEntry(p, text);
      case "balance_query": {
        const c = await resolveCustomer(p, { allowNew: false });
        if (!c) return;
        setView({ name: "customer", id: c.id });
        return say(`${hi(c)} का ${balanceOf(dataRef.current.entries, c.id)} रुपये बाकी है।`);
      }
      case "today_total": {
        const es = d.entries.filter((e) => isToday(e.created_at));
        const given = es.filter((e) => e.type === "credit").reduce((s, e) => s + e.amount, 0);
        const got = es.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0);
        setView({ name: "home" });
        return say(`आज ${given} रुपये उधार गया, और ${got} रुपये जमा हुए।`);
      }
      case "undo":
        return undoLast();
      case "edit_amount":
        return editLast(p.amount);
      case "remind_all": {
        const due = d.customers.filter((c) => balanceOf(d.entries, c.id) > 0 && c.phone);
        setView({ name: "reminders" });
        return say(`${due.length} लोगों को व्हाट्सएप अलर्ट भेजना है। हरा बटन दबाते जाइए, हर बार मैसेज तैयार मिलेगा।`);
      }
      case "remind_one": {
        const c = await resolveCustomer(p, { allowNew: false });
        if (!c) return;
        const bal = balanceOf(dataRef.current.entries, c.id);
        if (bal <= 0) return say(`${hi(c)} का कोई पैसा बाकी नहीं है।`);
        if (!c.phone) {
          setView({ name: "customer", id: c.id });
          return say(`${hi(c)} का व्हाट्सएप नंबर नहीं है। नीचे नंबर जोड़िए।`);
        }
        const opened = openWhatsApp(c, bal);
        return say(opened ? `${hi(c)} को ${bal} रुपये का अलर्ट व्हाट्सएप में तैयार है। भेजो दबाइए।` : `${hi(c)} का व्हाट्सएप खोलने के लिए हरा बटन दबाइए।`);
      }
      case "show_calendar":
        setView({ name: "calendar" });
        return say("तारीख वार हिसाब। किसी भी दिन पर दबाइए।");
      default: {
        await say("समझा नहीं। उधार लिखना है, पैसा जमा करना है, या हिसाब देखना है?");
        const v = await waitChoice("क्या करना है?", [
          { label: "उधार लिखना", value: "credit", sub: "रमेश को 50 रुपये उधार" },
          { label: "पैसा जमा", value: "payment", sub: "रमेश ने 200 दिए" },
          { label: "हिसाब देखना", value: "balance", sub: "रमेश का कितना बाकी?" },
        ]);
        const examples = {
          credit: "बोलिए: रमेश को पचास रुपये उधार।",
          payment: "बोलिए: रमेश ने दो सौ दिए।",
          balance: "बोलिए: रमेश का कितना बाकी है?",
        };
        if (examples[v]) await say(examples[v]);
      }
    }
  }

  function createCustomer(name) {
    const c = { id: newId("c"), display_name: name, name_hi: name, aliases: [name], phone: "" };
    commit({ ...dataRef.current, customers: [...dataRef.current.customers, c] });
    return c;
  }

  // Remember how the owner says this customer's name, so next time it's a sure match.
  function learnAlias(c, spoken) {
    if (!spoken || isSureMatch(c, spoken)) return c;
    const updated = { ...c, aliases: [...(c.aliases || []), spoken] };
    commit({ ...dataRef.current, customers: dataRef.current.customers.map((x) => (x.id === c.id ? updated : x)) });
    return updated;
  }

  async function resolveCustomer(p, { allowNew }) {
    const d = dataRef.current;
    const spoken = p.customer_name_spoken;
    const { match, candidates, sure } = matchCustomer(d.customers, spoken, p.matched_customer_id);
    if (match && sure) return match;

    // Close but not sure ("Chinky ki mummy" ≈ "Pinky ki mummy"): ask, never guess.
    if (match && spoken) {
      await say(allowNew ? `${hi(match)}? या नया ग्राहक, ${spoken}?` : `${hi(match)} कहा आपने?`);
      const fw = spoken.toLowerCase().split(/\s+/)[0];
      const v = await waitChoice(
        `“${spoken}” — कौन?`,
        [
          { label: match.display_name, value: "existing", sub: `${rs(balanceOf(d.entries, match.id))} बाकी` },
          ...(allowNew ? [{ label: `+ नया: ${spoken}`, value: "new", tone: "green" }] : []),
          { label: "रद्द करें", value: null, tone: "ghost" },
        ],
        {
          listenMs: 5000,
          matchVoice: (t) => {
            if (/(naya|नया|new)/i.test(t)) return allowNew ? "new" : null;
            if (isSureMatch(match, t) || isYes(t)) return "existing";
            if (fw && t.toLowerCase().includes(fw)) return allowNew ? "new" : null;
            if (isNo(t)) return allowNew ? "new" : null;
            return undefined;
          },
        },
      );
      if (v === "existing") return learnAlias(match, spoken);
      if (v === "new") return createCustomer(spoken);
      await say("ठीक है, रद्द किया।");
      return null;
    }

    if (candidates.length > 1) {
      const short = spoken || "कौन";
      await say(`कौनसे ${short}?`);
      const v = await waitChoice(
        `कौनसे ${short}?`,
        [...candidates.map((c) => ({ label: c.display_name, value: c.id, sub: `${rs(balanceOf(d.entries, c.id))} बाकी` })), { label: "रद्द करें", value: null, tone: "ghost" }],
        { listenMs: 5000, matchVoice: (t) => matchCustomer(candidates, t).match?.id },
      );
      return v && v !== "timeout" ? d.customers.find((c) => c.id === v) : null;
    }

    if (!spoken) {
      await say("किसका? नाम के साथ फिर से बोलिए।");
      return null;
    }
    if (!allowNew) {
      await say(`${spoken} नाम का कोई ग्राहक नहीं मिला।`);
      return null;
    }
    await say(`नया ग्राहक है? ${spoken}, जोड़ दूं?`);
    const v = await waitChoice(
      `नया ग्राहक जोड़ें: “${spoken}”?`,
      [
        { label: "हां, जोड़ो", value: "yes", tone: "green" },
        { label: "नहीं", value: "no", tone: "ghost" },
      ],
      { listenMs: 5000, matchVoice: (t) => (isNo(t) ? "no" : isYes(t) ? "yes" : undefined) },
    );
    if (v !== "yes") {
      await say("ठीक है, रद्द किया।");
      return null;
    }
    return createCustomer(spoken);
  }

  async function addEntry(p, transcript) {
    const isCredit = p.intent === "credit";
    let c = await resolveCustomer(p, { allowNew: isCredit });
    if (!c) return;

    let amount = p.amount;
    let confidence = p.confidence ?? 0.5;
    if (!amount) {
      await say("कितने रुपये?");
      let text = "";
      if (voiceMode.current) text = (await hear(6000)).text;
      const found = text ? parseAmounts(text) : [];
      amount = found.length ? found[found.length - 1].value : null;
      confidence = 0.75;
      if (!amount) {
        await say("रकम समझ नहीं आई, रकम के साथ फिर से बोलिए।");
        return;
      }
    }

    // Confirm loop: the owner can fix the amount or the name, then it reads back again.
    let pending;
    for (let round = 0; round < 4; round++) {
      const entries = dataRef.current.entries;
      const bal = balanceOf(entries, c.id);
      const usual = usualAmount(entries, c.id);
      const reasons = [];
      if (confidence < 0.8) reasons.push("आवाज़ पक्की नहीं");
      if (amount > 2000) reasons.push("₹2,000 से ज़्यादा");
      if (usual && amount >= usual * 10) reasons.push(`आम तौर पर ${rs(usual)}`);
      const alternatives = confidence >= 1 ? [] : confusableAlternatives(amount);
      const risky = reasons.length > 0 || alternatives.length > 0;

      pending = { type: isCredit ? "credit" : "payment", customer: c, items: p.items || [], amount, transcript, source: p.source, reasons, alternatives, newBal: bal + (isCredit ? amount : -amount) };
      setCard(pending);
      setPhase("confirm");

      const line = isCredit ? `${hi(c)}, ${amount} रुपये उधार।` : `${hi(c)} से ${amount} रुपये मिले।`;
      await say(risky ? `${line} ${digitsHindi(amount)} — ${amount} रुपये? हां बोलिए।` : `${line} अब कुल बाकी ${pending.newBal}। सही है?`);

      const options = [
        { label: "सही है", value: "yes", tone: "green", icon: "check" },
        ...alternatives.map((a) => ({ label: `${rs(a)} था`, value: a })),
        { label: "नाम बदलो", value: "rename" },
        { label: "गलत", value: "no", tone: "red", icon: "x" },
      ];
      const matchVoice = (t) => {
        const name = nameCorrection(t);
        if (name) return { rename: name };
        if (isNo(t)) return "no";
        if (isYes(t)) return "yes";
        const n = parseAmounts(t).pop()?.value;
        return n || undefined;
      };
      let v = await waitChoice(risky ? `${rs(amount)} पक्का?` : "सही है?", options, { listenMs: 4000, matchVoice });

      // Silence: safe entries auto-save (busy counter); risky ones wait for a tap.
      if (v === "timeout" && risky) v = await waitChoice(`${rs(amount)} पक्का? बटन दबाइए`, options);

      if (v === "rename") {
        await say("किसका है? नाम बोलिए।");
        const name = voiceMode.current ? (await hear(6000)).text : window.prompt("ग्राहक का नाम") || "";
        v = name.trim() ? { rename: nameCorrection(name) || name.trim() } : null;
        if (!v) continue;
      }
      if (v && typeof v === "object" && v.rename) {
        const nc = await resolveCustomer({ customer_name_spoken: v.rename }, { allowNew: isCredit });
        if (nc) c = nc;
        continue; // read back again with the corrected name
      }
      if (typeof v === "number") {
        amount = v;
        confidence = 1;
        continue; // read back again with the corrected amount
      }
      if (v === "no" || v === null) {
        setCard(null);
        await say("ठीक है, नहीं लिखा। फिर से बोलिए।");
        return;
      }
      break; // "yes" or a safe timeout
    }

    const entry = { id: newId("e"), customer_id: c.id, type: pending.type, items: pending.items, amount: pending.amount, transcript, created_at: Date.now() };
    commit({ ...dataRef.current, entries: [...dataRef.current.entries, entry] });
    ting();
    setCard({ ...pending, saved: true });
    setReply(`${c.display_name} — ${rs(entry.amount)} ${entry.type === "credit" ? "उधार" : "जमा"} लिख लिया`);
    showUndo(`${c.display_name} · ${rs(entry.amount)} ${entry.type === "credit" ? "उधार" : "जमा"}`, entry.id);
    setTimeout(() => setCard((cur) => (cur?.saved ? null : cur)), 1800);
  }

  function markSent(id) {
    const d = dataRef.current;
    commit({ ...d, sent: { ...(d.sent || {}), [id]: Date.now() } });
  }

  // Opens WhatsApp with the reminder typed in. Browsers may block this after a voice command
  // (no direct tap), so fall back to one big button that opens it.
  function openWhatsApp(c, bal) {
    const url = waLink(dataRef.current, c, bal);
    const w = window.open(url, "_blank", "noopener");
    if (w) markSent(c.id);
    else setWaPrompt({ c, url, bal });
    return Boolean(w);
  }

  function showUndo(text, entryId) {
    const id = Date.now();
    setToast({ id, text, entryId });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 10000);
  }

  function removeEntry(entryId) {
    commit({ ...dataRef.current, entries: dataRef.current.entries.filter((e) => e.id !== entryId) });
  }

  async function undoLast() {
    const d = dataRef.current;
    const last = d.entries[d.entries.length - 1];
    if (!last) return say("कोई एंट्री नहीं है।");
    const c = d.customers.find((x) => x.id === last.customer_id);
    await say(`पिछली एंट्री: ${hi(c)}, ${last.amount} रुपये। हटा दूं?`);
    const v = await waitChoice(
      `हटाएं? ${c?.display_name} · ${rs(last.amount)}`,
      [
        { label: "हां, हटाओ", value: "yes", tone: "red" },
        { label: "नहीं", value: "no", tone: "ghost" },
      ],
      { listenMs: 5000, matchVoice: (t) => (isNo(t) ? "no" : isYes(t) ? "yes" : undefined) },
    );
    if (v !== "yes") return say("ठीक है, नहीं हटाया।");
    removeEntry(last.id);
    setToast(null);
    await say("पिछली एंट्री हटा दी।");
  }

  async function editLast(amount) {
    const d = dataRef.current;
    const last = d.entries[d.entries.length - 1];
    if (!last || !amount) return say("क्या बदलना है, समझ नहीं आया।");
    const c = d.customers.find((x) => x.id === last.customer_id);
    commit({ ...d, entries: d.entries.map((e) => (e.id === last.id ? { ...e, amount } : e)) });
    ting();
    await say(`ठीक है, ${hi(c)} की आखिरी एंट्री अब ${amount} रुपये।`);
  }

  // ---------- derived ----------
  const rows = useMemo(
    () =>
      data.customers
        .map((c) => ({ c, bal: balanceOf(data.entries, c.id), days: lastPaymentDays(data.entries, c.id) }))
        .sort((a, b) => b.bal - a.bal),
    [data],
  );
  const stats = useMemo(() => {
    const es = data.entries.filter((e) => isToday(e.created_at));
    return {
      given: es.filter((e) => e.type === "credit").reduce((s, e) => s + e.amount, 0),
      got: es.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0),
      total: rows.reduce((s, r) => s + Math.max(0, r.bal), 0),
    };
  }, [data, rows]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  return (
    <div className="mx-auto min-h-screen max-w-md pb-44">
      <Header data={data} muted={muted} setMuted={setMuted} view={view} setView={setView} />
      {view.name === "home" && <Home data={data} stats={stats} rows={rows} setView={setView} />}
      {view.name === "customer" && <CustomerView data={data} id={view.id} markSent={markSent} commit={commit} />}
      {view.name === "reminders" && <Reminders data={data} rows={rows} muted={muted} markSent={markSent} />}
      {view.name === "calendar" && <CalendarView data={data} setView={setView} />}

      {waPrompt && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={() => setWaPrompt(null)}>
          <div className="sheet-up mx-auto mb-0 w-full max-w-md rounded-t-[32px] bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-200" />
            <div className="flex items-center gap-3">
              <Avatar c={waPrompt.c} size="h-12 w-12 text-xl" />
              <div>
                <div className="text-xl font-extrabold">{waPrompt.c.display_name}</div>
                <div className="text-sm text-stone-500">{rs(waPrompt.bal)} बाकी · मैसेज और UPI लिंक तैयार</div>
              </div>
            </div>
            <a
              href={waPrompt.url}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                markSent(waPrompt.c.id);
                setWaPrompt(null);
              }}
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#25d366] py-4 text-lg font-extrabold text-[#073b20]"
            >
              <Icon name="wa" className="h-6 w-6" /> WhatsApp खोलो
            </a>
          </div>
        </div>
      )}
      {view.name === "settings" && <Settings data={data} commit={commit} onReset={() => commit(resetDemo())} />}

      <VoiceLayer
        phase={phase}
        heard={heard}
        reply={reply}
        level={level}
        card={card}
        choice={choice}
        toast={toast}
        onMic={onMic}
        onPick={(v) => {
          unlockAudio();
          choiceResolver.current?.(v);
        }}
        onUndoToast={() => {
          removeEntry(toast.entryId);
          setToast(null);
          say("हटा दिया।");
        }}
        showKeyboard={showKeyboard}
        setShowKeyboard={setShowKeyboard}
        showHelp={showHelp}
        setShowHelp={setShowHelp}
        typed={typed}
        setTyped={setTyped}
        onTyped={(e) => {
          e.preventDefault();
          const t = typed;
          setTyped("");
          runTyped(t);
        }}
        onExample={(t) => {
          setShowHelp(false);
          runTyped(t);
        }}
        clearReply={() => setReply("")}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

function VoiceLayer(props) {
  const { phase, heard, reply, level, card, choice, toast, onMic, onPick, onUndoToast, showKeyboard, setShowKeyboard, showHelp, setShowHelp, typed, setTyped, onTyped, onExample, clearReply } = props;
  const listeningMain = phase === "listening";
  const thinking = phase === "thinking";
  const sheetOpen = card || choice;

  return (
    <>
      {(listeningMain || thinking) && !sheetOpen && <ListeningSheet phase={phase} heard={heard} level={level} onStop={onMic} />}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
        <div className="pointer-events-auto mx-auto max-w-md px-3">
          {toast && !sheetOpen && (
            <div className="sheet-up mb-2 flex items-center gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-white shadow-xl">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500">
                <Icon name="check" className="h-4 w-4" />
              </span>
              <span className="flex-1 text-[15px]">{toast.text}</span>
              <button onClick={onUndoToast} className="rounded-lg bg-white/10 px-3 py-1 text-sm font-bold text-amber-300">
                वापस लो
              </button>
            </div>
          )}

          {reply && !sheetOpen && !listeningMain && !thinking && (
            <div className="sheet-up mb-2 rounded-2xl bg-white px-4 py-3 shadow-lg ring-1 ring-stone-100">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 text-ink">
                  <Icon name="sound" className="h-5 w-5" />
                </span>
                <div className="flex-1">
                  <div className="text-[17px] leading-snug font-semibold text-stone-900">{reply}</div>
                  {heard && <div className="mt-1 text-sm text-stone-400">आपने कहा: “{heard}”</div>}
                </div>
                <button onClick={clearReply} className="text-stone-300" aria-label="बंद करें">
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {sheetOpen && (
            <div className="sheet-up mb-2 overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-stone-100">
              {card && <EntryCard card={card} />}
              {choice && (
                <div className="p-3 pt-2">
                  {!card && <div className="px-1 pt-2 pb-3 text-center text-lg font-bold">{choice.prompt}</div>}
                  {phase === "confirm" && level > 0 && (
                    <div className="mb-2 flex items-center justify-center gap-2 text-sm font-semibold text-ink">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> “हां” या “नहीं” बोलिए…
                    </div>
                  )}
                  <div className={`grid gap-2 ${choice.options.length === 2 ? "grid-cols-2" : choice.options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                    {choice.options.map((o) => (
                      <button
                        key={String(o.value)}
                        onClick={() => onPick(o.value)}
                        className={`flex min-h-16 flex-col items-center justify-center rounded-2xl px-2 py-3 text-[17px] font-bold transition active:scale-95 ${
                          o.tone === "green"
                            ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                            : o.tone === "red"
                              ? "bg-red-50 text-red-700"
                              : o.tone === "ghost"
                                ? "bg-stone-100 text-stone-500"
                                : "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {o.icon && <Icon name={o.icon} className="h-5 w-5" />}
                          {o.label}
                        </span>
                        {o.sub && <span className="mt-0.5 text-xs font-medium opacity-70">{o.sub}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* bottom bar */}
        <div className={`pointer-events-auto pt-3 ${listeningMain || thinking ? "" : "bg-linear-to-t from-paper via-paper to-paper/0"}`}>
          <div className="mx-auto max-w-md px-4 pb-5">
            {showKeyboard && (
              <form onSubmit={onTyped} className="sheet-up mb-3 flex gap-2">
                <input
                  autoFocus
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="जैसे: रमेश को 50 रुपये उधार"
                  className="min-w-0 flex-1 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[16px] shadow-sm outline-none focus:border-ink"
                />
                <button className="flex w-12 items-center justify-center rounded-2xl bg-ink text-white" aria-label="भेजो">
                  <Icon name="send" />
                </button>
              </form>
            )}
            <div className="flex items-center justify-between">
              <button
                onClick={() => setShowKeyboard(!showKeyboard)}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${showKeyboard ? "bg-ink text-white" : "bg-white text-stone-600"}`}
                aria-label="टाइप करें"
              >
                <Icon name="keyboard" />
              </button>

              <div className="relative flex flex-col items-center">
                <div className="relative flex h-[84px] w-[84px] items-center justify-center">
                  {(listeningMain || (phase === "confirm" && level > 0)) && <span className="pulse-ring absolute inset-0 rounded-full bg-saffron" />}
                  <span className="absolute inset-0 rounded-full bg-saffron/30 transition-transform duration-75" style={{ transform: `scale(${1 + level * 0.4})` }} />
                  <button
                    onClick={onMic}
                    aria-label="बोलिए"
                    className={`relative flex h-[76px] w-[76px] items-center justify-center rounded-full text-white shadow-xl transition active:scale-95 ${
                      listeningMain ? "bg-red-600 shadow-red-600/40" : "bg-saffron shadow-orange-600/40"
                    }`}
                  >
                    {listeningMain ? <span className="h-6 w-6 rounded-md bg-white" /> : <Icon name="mic" className="h-9 w-9" />}
                  </button>
                </div>
                <div className={`mt-1 text-xs font-bold ${listeningMain || thinking ? "text-white/70" : "text-stone-500"}`}>{listeningMain ? "रोकने के लिए दबाइए" : phase === "idle" ? "दबाकर बोलिए" : " "}</div>
              </div>

              <button onClick={() => setShowHelp(true)} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-stone-600 shadow-sm" aria-label="कैसे बोलें">
                <Icon name="help" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {showHelp && <HelpSheet onClose={() => setShowHelp(false)} onExample={onExample} />}
    </>
  );
}

function ListeningSheet({ phase, heard, level, onStop }) {
  const bars = 28;
  return (
    <div className="fixed inset-0 z-20 flex items-end bg-black/30 backdrop-blur-[2px]" onClick={onStop}>
      <div className="sheet-up mx-auto w-full max-w-md rounded-t-[32px] bg-ink px-6 pt-6 pb-40 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="text-center text-sm font-semibold tracking-wide text-emerald-200/80">{phase === "thinking" ? "समझ रहा हूं…" : "सुन रहा हूं… बोलिए"}</div>
        <div className="mt-5 flex h-16 items-center justify-center gap-[3px]">
          {phase === "thinking" ? (
            <span className="spin h-9 w-9 rounded-full border-4 border-white/20 border-t-amber-300" />
          ) : (
            Array.from({ length: bars }, (_, i) => {
              const wave = Math.sin((i / bars) * Math.PI);
              const h = 6 + wave * level * 58 * (0.6 + ((i * 37) % 10) / 25);
              return <span key={i} className="w-[5px] rounded-full bg-amber-300 transition-[height] duration-75" style={{ height: `${Math.min(64, h)}px` }} />;
            })
          )}
        </div>
        <div className="mt-5 min-h-[3.5rem] text-center text-[22px] leading-snug font-bold">{heard ? `“${heard}”` : <span className="text-white/40">“रमेश को पचास रुपये उधार”</span>}</div>
        {phase === "listening" && <div className="mt-2 text-center text-xs text-white/50">चुप होते ही अपने आप रुक जाएगा</div>}
      </div>
    </div>
  );
}

function EntryCard({ card }) {
  const credit = card.type === "credit";
  return (
    <div className={`p-4 transition-colors ${card.saved ? "bg-emerald-600 text-white" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar c={card.customer} size="h-12 w-12 text-xl" />
        <div className="min-w-0 flex-1">
          <div className={`text-xs font-extrabold tracking-wider ${card.saved ? "text-emerald-100" : credit ? "text-amber-700" : "text-emerald-700"}`}>
            {card.saved ? "✓ खाते में लिख लिया" : credit ? "उधार लिखना है" : "पैसा जमा करना है"}
          </div>
          <div className="truncate text-xl font-extrabold">{card.customer.display_name}</div>
        </div>
        <div className="tabular text-[40px] leading-none font-black">{rs(card.amount)}</div>
      </div>
      {card.items?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {card.items.map((i, k) => (
            <span key={k} className={`rounded-full px-3 py-1 text-sm font-semibold ${card.saved ? "bg-white/15" : "bg-stone-100 text-stone-700"}`}>
              {itemText(i)}
            </span>
          ))}
        </div>
      )}
      <div className={`mt-3 flex items-center justify-between text-sm ${card.saved ? "text-emerald-100" : "text-stone-500"}`}>
        <span>अब कुल बाकी</span>
        <span className="tabular font-bold">{rs(card.newBal)}</span>
      </div>
      {!card.saved && card.reasons?.length > 0 && (
        <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">⚠ ध्यान दें: {card.reasons.join(" · ")}</div>
      )}
      <div className={`mt-2 truncate text-xs ${card.saved ? "text-emerald-100/80" : "text-stone-400"}`}>
        🎙 “{card.transcript}” · {card.source === "ai" ? "AI" : "ऑफलाइन"}
      </div>
    </div>
  );
}

function HelpSheet({ onClose, onExample }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={onClose}>
      <div className="sheet-up mx-auto w-full max-w-md rounded-t-[32px] bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-200" />
        <div className="text-xl font-extrabold text-ink">ऐसे बोलिए</div>
        <div className="mb-3 text-sm text-stone-500">माइक दबाइए और आम बोलचाल में बोलिए। किसी लाइन पर दबाकर आज़माइए।</div>
        <ul className="space-y-2">
          {EXAMPLES.map(([tag, ex]) => (
            <li key={ex}>
              <button onClick={() => onExample(ex)} className="flex w-full items-center gap-3 rounded-2xl bg-stone-50 px-3 py-3 text-left active:bg-stone-100">
                <span className="w-16 shrink-0 rounded-lg bg-ink/10 py-1 text-center text-xs font-bold text-ink">{tag}</span>
                <span className="text-[16px] font-semibold text-stone-800">“{ex}”</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
