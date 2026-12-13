import { useEffect, useMemo, useRef, useState } from "react";
import { load, save, resetDemo, balanceOf, lastPaymentDays, usualAmount, todaysEntries, newId } from "./lib/store";
import { parseAmounts, confusableAlternatives, isYes, isNo, isNew, nameCorrection, baseName, parseItems, isSkip, localParse, cleanItems } from "./lib/localParser";
import { monthItems } from "./lib/report.js";
import { matchCustomer, isSureMatch } from "./lib/match";
import { listen, stopListening, speak, stopSpeaking, ting, canHear, micErrorMessage, configReady, unlockAudio } from "./lib/voice";
import { parse } from "./lib/api";
import { Header, Home, CustomerView, Reminders, CalendarView, ItemsReport, Settings, Icon, Avatar, rs, itemText, waLink } from "./screens";
import { ImportView } from "./ImportView.jsx";
import { t, setLang, nameOf, digitsSpoken } from "./lib/i18n.js";

const nm = nameOf;

export default function App() {
  const [data, setData] = useState(load);
  const dataRef = useRef(data);
  const commit = (next) => {
    dataRef.current = next;
    save(next);
    setData(next);
  };

  // The language chosen in Settings: set before anything renders, so every t() call uses it.
  const lang = data.settings.lang || "hi";
  setLang(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
  const [via, setVia] = useState(null); // "wispr" when the words came from Wispr Flow
  const viaRef = useRef(null);
  const [waPrompt, setWaPrompt] = useState(null); // shown when the browser blocks opening WhatsApp
  const [, setReady] = useState(false);

  const busy = useRef(false);
  const voiceMode = useRef(true);
  const choiceResolver = useRef(null);
  const choiceMatch = useRef(null);
  const textWaiter = useRef(null);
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
        choiceMatch.current = null;
        setChoice(null);
        stopListening();
        resolve(v);
      };
      choiceResolver.current = finish;
      choiceMatch.current = matchVoice; // an answer dictated into the Wispr box counts too
      setChoice({ prompt, options });
      // The mic opens for the answer whichever way the command came in (mic, typing or
      // Wispr). Silence only counts as "timeout" for spoken commands; otherwise the
      // buttons simply stay up until tapped.
      const spoken = voiceMode.current;
      if (listenMs && canHear()) {
        setPhase("confirm"); // shows the "say yes or no" hint and the pulsing mic
        hear(listenMs).then(({ text, error }) => {
          if (done || error) return; // mic problem: wait for a tap
          const v = text ? matchVoice?.(text) : undefined;
          if (v !== undefined) finish(v);
          else if (!text && spoken) finish("timeout");
        });
      }
    });
  }

  // The next answer from the Wispr box (e.g. the amount, when it was left out).
  function nextTyped(ms = 20000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        textWaiter.current = null;
        resolve("");
      }, ms);
      textWaiter.current = (x) => {
        clearTimeout(timer);
        textWaiter.current = null;
        resolve(x);
      };
    });
  }
  // A follow-up answer: by mic in voice mode, from the Wispr box in Wispr mode.
  async function ask(ms) {
    if (voiceMode.current && canHear()) return (await hear(ms)).text;
    if (viaRef.current === "wispr") {
      setShowKeyboard(true); // reopen the box for the answer
      return nextTyped();
    }
    return "";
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
    viaRef.current = null;
    setVia(null);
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
        await say(t("notClear"));
        return;
      }
      await handle(text);
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  }

  // Text from the Wispr Flow box (dictated) or typed. Dictated text keeps the voice flow:
  // the app still speaks and listens for "haan".
  async function runTyped(text, source = null) {
    if (!text.trim()) return;
    // Mid-conversation: the dictated text answers the open question ("haan", "nahi", an amount, a name).
    if (textWaiter.current) {
      setHeard(text);
      return textWaiter.current(text);
    }
    if (choiceResolver.current) {
      const v = choiceMatch.current?.(text);
      if (v !== undefined) {
        setHeard(text);
        choiceResolver.current(v);
      }
      return;
    }
    if (busy.current) return;
    busy.current = true;
    // Wispr Flow does the listening, so the app doesn't open its own mic; replies are still spoken.
    voiceMode.current = false;
    viaRef.current = source;
    setVia(source);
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
    p.customer_name_spoken = baseName(p.customer_name_spoken);
    p.items = cleanItems(p.items);
    // The AI sometimes drops describing words ("बाजू वाले शुक्ला जी" → "शुक्ला जी"), which
    // tell two Shuklas apart. If the on-device reading has the same name with more words, use it.
    const local = baseName(localParse(text).customer_name_spoken);
    const ai = p.customer_name_spoken;
    if (ai && local && local !== ai && local.includes(ai) && local.split(/\s+/).length > ai.split(/\s+/).length) {
      p.customer_name_spoken = local;
      if (p.matched_customer_id) p.matched_customer_id = null; // re-match on the full name
    }
    setPhase("speaking");

    switch (p.intent) {
      case "credit":
      case "payment":
        return addEntry(p, text);
      case "balance_query": {
        const c = await resolveCustomer(p, { allowNew: false });
        if (!c) return;
        setView({ name: "customer", id: c.id });
        return say(t("balanceIs", { name: nm(c), n: balanceOf(dataRef.current.entries, c.id) }));
      }
      case "today_total": {
        const es = todaysEntries(d.entries);
        const given = es.filter((e) => e.type === "credit").reduce((s, e) => s + e.amount, 0);
        const got = es.filter((e) => e.type === "payment").reduce((s, e) => s + e.amount, 0);
        setView({ name: "home" });
        return say(t("todayTotal", { given, got }));
      }
      case "undo":
        return undoLast();
      case "edit_amount":
        return editLast(p.amount);
      case "remind_all": {
        const due = d.customers.filter((c) => balanceOf(d.entries, c.id) > 0 && c.phone);
        setView({ name: "reminders" });
        return say(t("remindAll", { n: due.length }));
      }
      case "remind_one": {
        const c = await resolveCustomer(p, { allowNew: false });
        if (!c) return;
        const bal = balanceOf(dataRef.current.entries, c.id);
        if (bal <= 0) return say(t("nothingDue", { name: nm(c) }));
        if (!c.phone) {
          setView({ name: "customer", id: c.id });
          return say(t("noPhone", { name: nm(c) }));
        }
        const opened = openWhatsApp(c, bal);
        return say(opened ? t("remindReady", { name: nm(c), n: bal }) : t("remindTap", { name: nm(c) }));
      }
      case "show_calendar":
        setView({ name: "calendar" });
        return say(t("calendarSay"));
      case "import_old":
        setView({ name: "import" });
        return say(t("importSay"));
      case "items_report": {
        setView({ name: "items" });
        const now = new Date();
        const r = monthItems(dataRef.current, now.getFullYear(), now.getMonth());
        if (!r.items.length) return say(t("noItemsMonth"));
        return say(t("reportSay", { item: r.items[0].name, n: r.items[0].times, total: Math.round(r.credit) }));
      }
      default: {
        await say(t("notUnderstood"));
        const v = await waitChoice(t("whatToDo"), [
          { label: t("optCredit"), value: "credit", sub: t("exCredit") },
          { label: t("optPayment"), value: "payment", sub: t("exPayment") },
          { label: t("optBalance"), value: "balance", sub: t("exBalance") },
        ]);
        const examples = { credit: t("sayCredit"), payment: t("sayPayment"), balance: t("sayBalance") };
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
      await say(allowNew ? t("askWhichOrNew", { match: nm(match), spoken }) : t("askDidYouSay", { match: nm(match) }));
      const fw = spoken.toLowerCase().split(/\s+/)[0];
      const v = await waitChoice(
        t("who", { spoken }),
        [
          { label: nm(match), value: "existing", sub: t("dueSub", { amt: rs(balanceOf(d.entries, match.id)) }) },
          ...(allowNew ? [{ label: t("newPrefix", { spoken }), value: "new", tone: "green" }] : []),
          { label: t("cancel"), value: null, tone: "ghost" },
        ],
        {
          listenMs: 5000,
          matchVoice: (x) => {
            if (isNew(x)) return allowNew ? "new" : null;
            if (isSureMatch(match, x) || isYes(x)) return "existing";
            if (fw && x.toLowerCase().includes(fw)) return allowNew ? "new" : null;
            if (isNo(x)) return allowNew ? "new" : null;
            return undefined;
          },
        },
      );
      if (v === "existing") return learnAlias(match, spoken);
      if (v === "new") return createCustomer(spoken);
      await say(t("cancelled"));
      return null;
    }

    if (candidates.length > 1) {
      const short = spoken || t("whoDefault");
      await say(t("whichOne", { name: short }));
      const v = await waitChoice(
        t("whichOne", { name: short }),
        [
          ...candidates.map((c) => ({ label: nm(c), value: c.id, sub: t("dueSub", { amt: rs(balanceOf(d.entries, c.id)) }) })),
          // Maybe a third person with the same surname ("मंदिर वाले शुक्ला जी").
          ...(allowNew && spoken ? [{ label: t("newPrefix", { spoken }), value: "new", tone: "green" }] : []),
          { label: t("cancel"), value: null, tone: "ghost" },
        ],
        { listenMs: 5000, matchVoice: (x) => (allowNew && isNew(x) ? "new" : matchCustomer(candidates, x).match?.id) },
      );
      if (v === "new") return createCustomer(spoken);
      return v && v !== "timeout" ? d.customers.find((c) => c.id === v) : null;
    }

    if (!spoken) {
      await say(t("whose"));
      return null;
    }
    if (!allowNew) {
      await say(t("noSuchCustomer", { spoken }));
      return null;
    }
    await say(t("newCustomerQ", { spoken }));
    const addOptions = [
      { label: t("yesAdd"), value: "yes", tone: "green" },
      { label: t("no"), value: "no", tone: "ghost" },
    ];
    let v = await waitChoice(t("addNewTitle", { spoken }), addOptions, { listenMs: 6000, matchVoice: (x) => (isNo(x) ? "no" : isYes(x) ? "yes" : undefined) });
    if (v === "timeout") v = await waitChoice(t("addNewTitle", { spoken }), addOptions); // no answer heard: wait for a tap
    if (v !== "yes") {
      await say(t("cancelled"));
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
      await say(t("howMuch"));
      const text = await ask(6000);
      const found = text ? parseAmounts(text) : [];
      amount = found.length ? found[found.length - 1].value : null;
      confidence = 0.75;
      if (!amount) {
        await say(t("amountNotClear"));
        return;
      }
    }

    // Credit with no items said: ask what they took (a skip button, or "kuch nahi").
    let items = p.items || [];
    if (isCredit && !items.length) items = await askItems();

    // Confirm loop: the owner can fix the amount or the name, then it reads back again.
    let pending;
    for (let round = 0; round < 4; round++) {
      const entries = dataRef.current.entries;
      const bal = balanceOf(entries, c.id);
      const usual = usualAmount(entries, c.id);
      const reasons = [];
      if (confidence < 0.8) reasons.push(t("reasonVoice"));
      if (amount > 2000) reasons.push(t("reasonBig"));
      if (usual && amount >= usual * 10) reasons.push(t("reasonUsual", { amt: rs(usual) }));
      const alternatives = confidence >= 1 ? [] : confusableAlternatives(amount);
      const risky = reasons.length > 0 || alternatives.length > 0;

      pending = { type: isCredit ? "credit" : "payment", customer: c, items, amount, transcript, source: viaRef.current || p.source, reasons, alternatives, newBal: bal + (isCredit ? amount : -amount) };
      setCard(pending);
      setPhase("confirm");

      const line = isCredit ? t("lineCredit", { name: nm(c), n: amount }) : t("linePayment", { name: nm(c), n: amount });
      await say(risky ? `${line} ${t("riskyQ", { digits: digitsSpoken(amount), n: amount })}` : `${line} ${t("safeQ", { bal: pending.newBal })}`);

      const options = [
        { label: t("correct"), value: "yes", tone: "green", icon: "check" },
        ...alternatives.map((a) => ({ label: t("wasAmt", { amt: rs(a) }), value: a })),
        { label: t("changeName"), value: "rename" },
        { label: t("wrong"), value: "no", tone: "red", icon: "x" },
      ];
      const matchVoice = (x) => {
        const name = nameCorrection(x);
        if (name) return { rename: name };
        if (isNo(x)) return "no";
        if (isYes(x)) return "yes";
        const n = parseAmounts(x).pop()?.value;
        return n || undefined;
      };
      let v = await waitChoice(risky ? t("sureQ", { amt: rs(amount) }) : t("rightQ"), options, { listenMs: 4000, matchVoice });

      // Silence: safe entries auto-save (busy counter); risky ones wait for a tap.
      if (v === "timeout" && risky) v = await waitChoice(t("sureTap", { amt: rs(amount) }), options);

      if (v === "rename") {
        await say(t("whoseName"));
        let name = await ask(6000);
        if (!name && !voiceMode.current && viaRef.current !== "wispr") name = window.prompt(t("customerName")) || "";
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
        await say(t("notSaved"));
        return;
      }
      break; // "yes" or a safe timeout
    }

    const entry = { id: newId("e"), customer_id: c.id, type: pending.type, items: pending.items, amount: pending.amount, transcript, created_at: Date.now() };
    commit({ ...dataRef.current, entries: [...dataRef.current.entries, entry] });
    ting();
    setCard({ ...pending, saved: true });
    const type = t(entry.type === "credit" ? "credit" : "payment");
    setReply(t("savedReply", { name: nm(c), amt: rs(entry.amount), type }));
    showUndo(`${nm(c)} · ${rs(entry.amount)} ${type}`, entry.id);
    setTimeout(() => setCard((cur) => (cur?.saved ? null : cur)), 1800);
  }

  async function askItems() {
    await say(t("itemsQ"));
    if (viaRef.current === "wispr") setShowKeyboard(true); // answer by dictating into the box
    const v = await waitChoice(t("itemsTitle"), [{ label: t("skipItems"), value: "skip", icon: "x" }], {
      listenMs: 7000,
      matchVoice: (x) => (isSkip(x) ? "skip" : { said: x }),
    });
    return v && typeof v === "object" && v.said ? parseItems(v.said).items : [];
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
    if (!last) return say(t("noEntries"));
    const c = d.customers.find((x) => x.id === last.customer_id);
    await say(t("undoQ", { name: nm(c), n: last.amount }));
    const delOptions = [
      { label: t("yesDelete"), value: "yes", tone: "red" },
      { label: t("no"), value: "no", tone: "ghost" },
    ];
    let v = await waitChoice(t("deleteQ", { name: nm(c), amt: rs(last.amount) }), delOptions, { listenMs: 6000, matchVoice: (x) => (isNo(x) ? "no" : isYes(x) ? "yes" : undefined) });
    if (v === "timeout") v = await waitChoice(t("deleteQ", { name: nm(c), amt: rs(last.amount) }), delOptions);
    if (v !== "yes") return say(t("notDeleted"));
    removeEntry(last.id);
    setToast(null);
    await say(t("deletedLast"));
  }

  async function editLast(amount) {
    const d = dataRef.current;
    const last = d.entries[d.entries.length - 1];
    if (!last || !amount) return say(t("editUnclear"));
    const c = d.customers.find((x) => x.id === last.customer_id);
    commit({ ...d, entries: d.entries.map((e) => (e.id === last.id ? { ...e, amount } : e)) });
    ting();
    await say(t("edited", { name: nm(c), n: amount }));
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
    const es = todaysEntries(data.entries);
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
      {view.name === "items" && <ItemsReport data={data} setView={setView} />}
      {view.name === "import" && <ImportView data={data} commit={commit} setView={setView} say={(x) => speak(x, { muted: mutedRef.current })} />}

      {waPrompt && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={() => setWaPrompt(null)}>
          <div className="sheet-up mx-auto mb-0 w-full max-w-md rounded-t-[32px] bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-200" />
            <div className="flex items-center gap-3">
              <Avatar c={waPrompt.c} size="h-12 w-12 text-xl" />
              <div>
                <div className="text-xl font-extrabold">{nm(waPrompt.c)}</div>
                <div className="text-sm text-stone-500">
                  {t("dueSub", { amt: rs(waPrompt.bal) })} · {t("waReady")}
                </div>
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
              <Icon name="wa" className="h-6 w-6" /> {t("openWa")}
            </a>
          </div>
        </div>
      )}
      {view.name === "settings" && (
        <Settings
          data={data}
          commit={commit}
          setView={setView}
          onReset={() => {
            const fresh = resetDemo();
            commit({ ...fresh, settings: { ...fresh.settings, lang } });
          }}
        />
      )}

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
          say(t("deleted"));
        }}
        showKeyboard={showKeyboard}
        setShowKeyboard={setShowKeyboard}
        showHelp={showHelp}
        setShowHelp={setShowHelp}
        typed={typed}
        setTyped={setTyped}
        onTyped={(text, source) => {
          setTyped("");
          setShowKeyboard(false); // sent: put the box away so the reply and card are visible
          runTyped(text, source);
        }}
        via={via}
        lang={lang}
        onExample={(text) => {
          setShowHelp(false);
          runTyped(text);
        }}
        clearReply={() => setReply("")}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

function VoiceLayer(props) {
  const { phase, heard, reply, level, card, choice, toast, onMic, onPick, onUndoToast, showKeyboard, setShowKeyboard, showHelp, setShowHelp, typed, setTyped, onTyped, onExample, clearReply, via, lang } = props;
  const listeningMain = phase === "listening";
  const thinking = phase === "thinking";
  const sheetOpen = card || choice;

  return (
    <>
      {(listeningMain || thinking) && !sheetOpen && <ListeningSheet phase={phase} heard={heard} level={level} onStop={onMic} via={via} />}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
        <div className="pointer-events-auto mx-auto max-w-md px-3">
          {toast && !sheetOpen && (
            <div className="sheet-up mb-2 flex items-center gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-white shadow-xl">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500">
                <Icon name="check" className="h-4 w-4" />
              </span>
              <span className="flex-1 text-[15px]">{toast.text}</span>
              <button onClick={onUndoToast} className="rounded-lg bg-white/10 px-3 py-1 text-sm font-bold text-amber-300">
                {t("undoBtn")}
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
                  {heard && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-stone-400">
                      {via === "wispr" && <WisprTag />}
                      {t("youSaid", { t: heard })}
                    </div>
                  )}
                </div>
                <button onClick={clearReply} className="text-stone-300" aria-label={t("close")}>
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
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> {t("sayYesNo")}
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
            {showKeyboard && <WisprBox key={lang} typed={typed} setTyped={setTyped} onSubmit={onTyped} onClose={() => setShowKeyboard(false)} />}
            <div className="flex items-center justify-between">
              <button
                data-wispr-toggle
                onClick={() => setShowKeyboard(!showKeyboard)}
                className={`flex h-12 items-center gap-1.5 rounded-2xl px-3 shadow-sm ${showKeyboard ? "bg-stone-900 text-white" : "bg-white text-stone-700"}`}
                aria-label={t("wisprTitle")}
                aria-pressed={showKeyboard}
              >
                <WisprMark className="h-5 w-5" />
                <Icon name="keyboard" className="h-4 w-4 opacity-60" />
              </button>

              <div className="relative flex flex-col items-center">
                <div className="relative flex h-[84px] w-[84px] items-center justify-center">
                  {(listeningMain || (phase === "confirm" && level > 0)) && <span className="pulse-ring absolute inset-0 rounded-full bg-saffron" />}
                  <span className="absolute inset-0 rounded-full bg-saffron/30 transition-transform duration-75" style={{ transform: `scale(${1 + level * 0.4})` }} />
                  <button
                    onClick={onMic}
                    aria-label={t("speak")}
                    className={`relative flex h-[76px] w-[76px] items-center justify-center rounded-full text-white shadow-xl transition active:scale-95 ${
                      listeningMain ? "bg-red-600 shadow-red-600/40" : "bg-saffron shadow-orange-600/40"
                    }`}
                  >
                    {listeningMain ? <span className="h-6 w-6 rounded-md bg-white" /> : <Icon name="mic" className="h-9 w-9" />}
                  </button>
                </div>
                <div className={`mt-1 text-xs font-bold ${listeningMain || thinking ? "text-white/70" : "text-stone-500"}`}>{listeningMain ? t("tapToStop") : phase === "idle" ? t("tapToSpeak") : " "}</div>
              </div>

              <button onClick={() => setShowHelp(true)} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-stone-600 shadow-sm" aria-label={t("howToSpeak")}>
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

// Wispr Flow's mark (a voice-wave in a dark tile), drawn here so no image is needed.
export function WisprMark({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#151515" />
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round">
        <path d="M7 10v4" />
        <path d="M10.3 7.5v9" />
        <path d="M13.7 9v6" />
        <path d="M17 11v2" />
      </g>
    </svg>
  );
}
function WisprTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-white">
      <WisprMark className="h-3 w-3" /> Wispr Flow
    </span>
  );
}

// A text box made for Wispr Flow dictation. Nothing runs until the send arrow (or Enter)
// is pressed, so the owner can read and fix the words first.
function WisprBox({ typed, setTyped, onSubmit, onClose }) {
  const burst = useRef(false); // set when words land in one go, i.e. dictated by Wispr
  const ref = useRef(null);
  const formRef = useRef(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  // A tap anywhere outside the box closes it (the keyboard button toggles it itself).
  useEffect(() => {
    const away = (e) => {
      if (formRef.current?.contains(e.target) || e.target.closest?.("[data-wispr-toggle]")) return;
      onClose();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [onClose]);
  const submit = (text, source) => {
    burst.current = false;
    if (text.trim()) onSubmit(text.trim(), source);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(typed, burst.current ? "wispr" : "typed");
      }}
      ref={formRef}
      className="sheet-up mb-3 rounded-3xl bg-stone-900 p-2.5 text-white shadow-xl"
    >
      <div className="flex items-center gap-2 px-1.5 pt-0.5 pb-2">
        <WisprMark className="h-5 w-5 rounded-md ring-1 ring-white/20" />
        <span className="text-sm font-bold">{t("wisprTitle")}</span>
      </div>
      <div className="flex gap-2">
        <input
          ref={ref}
          value={typed}
          onChange={(e) => {
            const next = e.target.value;
            const added = next.length - typed.length;
            const inputType = e.nativeEvent?.inputType || "";
            setTyped(next);
            // Dictation lands as a paste or several words at once.
            if (added >= 4 || inputType === "insertFromPaste" || inputType === "insertReplacementText") burst.current = true;
            if (!next) burst.current = false;
          }}
          placeholder={t("typeHere")}
          className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-3 text-[16px] text-stone-900 outline-none placeholder:text-stone-400"
        />
        <button className="flex w-12 items-center justify-center rounded-2xl bg-saffron text-white" aria-label={t("send")}>
          <Icon name="send" />
        </button>
      </div>
      <div className="px-1.5 pt-2 text-[12px] leading-snug text-white/70">{t("wisprHint")}</div>
      <div className="px-1.5 pt-1 text-[11px] leading-snug text-white/45">{t("wisprKeys")}</div>
    </form>
  );
}

function ListeningSheet({ phase, heard, level, onStop, via }) {
  const bars = 28;
  return (
    <div className="fixed inset-0 z-20 flex items-end bg-black/30 backdrop-blur-[2px]" onClick={onStop}>
      <div className="sheet-up mx-auto w-full max-w-md rounded-t-[32px] bg-ink px-6 pt-6 pb-40 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-center gap-2 text-center text-sm font-semibold text-emerald-200/80">
          {via === "wispr" && phase === "thinking" && <WisprTag />}
          {phase === "thinking" ? t("thinking") : t("listening")}
        </div>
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
        <div className="mt-5 min-h-[3.5rem] text-center text-[22px] leading-snug font-bold">{heard ? `“${heard}”` : <span className="text-white/40">“{t("exCredit")}”</span>}</div>
        {phase === "listening" && <div className="mt-2 text-center text-xs text-white/50">{t("autoStop")}</div>}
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
          <div className={`text-xs font-extrabold ${card.saved ? "text-emerald-100" : credit ? "text-amber-700" : "text-emerald-700"}`}>
            {card.saved ? t("cardSaved") : credit ? t("cardCredit") : t("cardPayment")}
          </div>
          <div className="truncate text-xl font-extrabold">{nameOf(card.customer)}</div>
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
        <span>{t("newTotal")}</span>
        <span className="tabular font-bold">{rs(card.newBal)}</span>
      </div>
      {!card.saved && card.reasons?.length > 0 && (
        <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
          {t("careful")} {card.reasons.join(" · ")}
        </div>
      )}
      <div className={`mt-2 truncate text-xs ${card.saved ? "text-emerald-100/80" : "text-stone-400"}`}>
        🎙 “{card.transcript}” · {card.source === "wispr" ? t("viaWispr") : card.source === "ai" ? "Sarvam AI" : t("offline")}
      </div>
    </div>
  );
}

function HelpSheet({ onClose, onExample }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={onClose}>
      <div className="sheet-up mx-auto max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-200" />
        <div className="text-xl font-extrabold text-ink">{t("helpTitle")}</div>
        <div className="mb-3 text-sm text-stone-500">{t("helpSub")}</div>
        <ul className="space-y-2">
          {t("examples").map(([tag, ex]) => (
            <li key={ex}>
              <button onClick={() => onExample(ex)} className="flex w-full items-center gap-3 rounded-2xl bg-stone-50 px-3 py-3 text-left active:bg-stone-100">
                <span className="w-20 shrink-0 rounded-lg bg-ink/10 px-1 py-1 text-center text-xs font-bold text-ink">{tag}</span>
                <span className="text-[16px] font-semibold text-stone-800">“{ex}”</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
