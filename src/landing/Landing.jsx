import { useEffect, useRef, useState } from "react";
import { createShopScene, VISITS } from "./shopScene";
import { createSound } from "./sound";
import { Logo, LogoMark } from "../Logo.jsx";

const inr = (n) => "₹" + n.toLocaleString("en-IN");

const SEED = [
  { name: "पिंकी की मम्मी", kind: "credit", amount: 60, item: "दूध", at: 1 },
  { name: "वर्मा आंटी", kind: "payment", amount: 300, at: 0 },
];

const STEPS = [
  { n: 1, hi: "ग्राहक आया", en: "A customer asks for goods on credit" },
  { n: 2, hi: "दुकानदार बोला", en: "The owner says it out loud, in Hindi" },
  { n: 3, hi: "खाते में दर्ज", en: "Read back, confirmed, saved" },
];

const CAPTIONS = [
  ["रमेश जी आटा और तेल ले रहे हैं, पैसे बाद में देंगे।", "दुकानदार ने फ़ोन में बस इतना बोला:", "सुनाकर पक्का किया, और रमेश के खाते में ₹240 जुड़ गए।"],
  ["सुनीता जी पिछला हिसाब चुकाने आईं।", "हाथ में पैसे, मुँह से हिसाब:", "₹500 जमा हुए, बाकी अपने-आप घट गया।"],
  ["छोटू मम्मी के लिए दूध और ब्रेड लेने आया।", "नया नाम? कोई बात नहीं:", "छोटू की मम्मी का खाता खुल गया, ₹85 के साथ।"],
  ["शर्मा जी पूछ रहे हैं कि कितना बाकी है।", "बही पलटने की ज़रूरत नहीं:", "जवाब तुरंत, ₹1,240। कल WhatsApp पर याद भी दिला देगा।"],
];

const FEATURES = [
  { icon: "🎙️", t: "हिंदी, हिंग्लिश, जैसे आप बोलते हैं", d: "“रमेश को ढाई सौ उधार”, “Sharma ji ne 500 diye”. Number words, nicknames and mixed scripts all work." },
  { icon: "🔁", t: "हर एंट्री पढ़कर सुनाता है", d: "Nothing is saved until you hear it back and say हाँ. Wrong name? Just say “नहीं, चिंकी की मम्मी”." },
  { icon: "💬", t: "WhatsApp पर याद दिलाए", d: "“सबको अलर्ट भेजो” sends every overdue customer a polite reminder with your UPI link." },
  { icon: "📅", t: "दिन-दिन का हिसाब", d: "A calendar shows how much udhaar went out each day, and who still owes you." },
];

export default function Landing({ onStart }) {
  const host = useRef(null);
  const overlay = useRef(null);
  const leader = useRef(null);
  const leaderDot = useRef(null);
  const card = useRef(null);
  const [step, setStep] = useState(0);
  const [visit, setVisit] = useState(0);
  const [entries, setEntries] = useState(SEED);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [fresh, setFresh] = useState(null);
  const [total, setTotal] = useState(18640);
  const [sound] = useState(createSound);
  // Sound is on by default (unless the visitor turned it off before). Browsers keep it
  // silent until the first tap or key press on the page, so we unlock it then.
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem("bk-landing-sound") !== "off");
  const toggleSound = () => {
    if (sound.on) sound.disable();
    else sound.enable();
    setSoundOn(sound.on);
    localStorage.setItem("bk-landing-sound", sound.on ? "on" : "off");
  };
  useEffect(() => {
    sound.preload();
    if (localStorage.getItem("bk-landing-sound") !== "off") sound.enable();
    const events = ["pointerdown", "keydown", "touchstart"];
    const unlock = () => sound.unlock();
    events.forEach((e) => window.addEventListener(e, unlock, { capture: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, unlock, { capture: true }));
      sound.disable();
    };
  }, [sound]);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dispose = createShopScene({
      host: host.current,
      overlay: overlay.current,
      leader: leader.current,
      leaderDot: leaderDot.current,
      card: card.current,
      reducedMotion: reduced,
      sound,
      onEvent(e) {
        if (e.type === "step") {
          setStep(e.step);
          setVisit(e.visit);
          if (e.step === 1) {
            setTranscript("");
            setReply("");
          }
        } else if (e.type === "listen") setListening(e.on);
        else if (e.type === "transcript") setTranscript(e.text);
        else if (e.type === "reply") setReply(e.text);
        else if (e.type === "entry") {
          if (e.entry.kind === "balance") return setFresh({ ...e.entry });
          setEntries((list) => [e.entry, ...list].slice(0, 5));
          setTotal((t) => t + (e.entry.kind === "credit" ? e.entry.amount : -e.entry.amount));
          setFresh(e.entry);
        }
      },
    });
    return dispose;
  }, [sound]);

  const v = VISITS[visit];
  const caption = CAPTIONS[visit];

  return (
    <div className="min-h-dvh bg-paper text-stone-900">
      {/* ---------------- hero ---------------- */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 landing-paper" />
        <div className="relative mx-auto grid min-h-dvh max-w-[1500px] grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* left: words */}
          <div className="flex flex-col px-6 pb-10 pt-6 sm:px-10 lg:pb-12 lg:pl-14 lg:pr-6">
            <nav className="flex items-center justify-between">
              <Logo size={42} />
              <button onClick={onStart} className="rounded-full border border-ink/15 bg-white/70 px-4 py-2 text-sm font-bold text-ink backdrop-blur transition hover:bg-white">
                ऐप खोलें →
              </button>
            </nav>

            <div className="my-auto pt-10 lg:pt-0">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-saffron/10 px-3 py-1.5 text-sm font-bold text-saffron">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-saffron" />
                </span>
                Voice-first udhaar ledger for kirana stores
              </div>
              <h1 className="text-[clamp(2.8rem,6vw,5.4rem)] font-extrabold leading-[0.98] tracking-tight text-ink">
                बोलो,
                <br />
                <span className="relative inline-block">
                  खाता लिख गया।
                  <svg className="absolute -bottom-2 left-0 w-full text-saffron" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden>
                    <path d="M2 10 C 80 2, 200 2, 298 8" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" className="draw-line" />
                  </svg>
                </span>
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-stone-600">
                The shopkeeper says <b className="text-stone-900">“रमेश को 240 रुपये उधार”</b>. Bolke Khata reads it back, saves it on a yes, and later reminds Ramesh on WhatsApp with a UPI link. No typing, no lost bahi.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={onStart}
                  className="group inline-flex items-center gap-3 rounded-2xl bg-saffron px-7 py-4 text-lg font-extrabold text-white shadow-xl shadow-saffron/30 transition hover:-translate-y-0.5 hover:bg-orange-700"
                >
                  शुरू करें · Get started
                  <span className="transition group-hover:translate-x-1">→</span>
                </button>
                <a href="#how" className="rounded-2xl px-5 py-4 text-base font-bold text-ink hover:bg-ink/5">
                  कैसे काम करता है?
                </a>
              </div>

              {/* live caption, in sync with the shop */}
              <div className="mt-10 max-w-xl rounded-3xl border border-stone-200/80 bg-white/80 p-5 shadow-[0_20px_60px_-30px_rgba(11,61,46,0.35)] backdrop-blur">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.18em] text-stone-400">अभी दुकान पर · live</span>
                  <span className="text-xs font-semibold text-stone-400">{v.name}</span>
                </div>
                <ol className="grid grid-cols-3 gap-2">
                  {STEPS.map((s) => (
                    <li key={s.n} className={`rounded-2xl px-3 py-2.5 transition-all duration-500 ${step === s.n ? "bg-ink text-white shadow-lg shadow-ink/25" : step > s.n ? "bg-emerald-50 text-ink" : "bg-stone-100 text-stone-400"}`}>
                      <div className="text-[11px] font-bold opacity-70">{step > s.n ? "✓" : s.n}</div>
                      <div className="text-sm font-extrabold leading-tight">{s.hi}</div>
                    </li>
                  ))}
                </ol>
                <div key={`${visit}-${step}`} className="caption-in mt-4 min-h-[3.5rem] text-[17px] leading-snug text-stone-700">
                  {step <= 1 && caption[0]}
                  {step === 2 && (
                    <>
                      {caption[1]} <b className="text-saffron">“{v.say}”</b>
                    </>
                  )}
                  {step === 3 && caption[2]}
                </div>
                <div className="mt-1 text-xs text-stone-400">{STEPS[Math.max(0, step - 1)].en}</div>
              </div>
            </div>
          </div>

          {/* right: the shop */}
          <div className="relative h-[440px] sm:h-[560px] lg:h-auto">
            <div className="absolute inset-3 overflow-hidden rounded-[2.2rem] shop-sky lg:inset-y-5 lg:left-0 lg:right-5">
              <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-amber-200/70 blur-3xl" />
              <div className="absolute left-10 top-16 h-10 w-28 rounded-full bg-white/70 blur-md" />
              <div className="absolute left-1/2 top-8 h-8 w-20 rounded-full bg-white/60 blur-md" />
              <div ref={host} className="absolute inset-0" />
              <button
                onClick={toggleSound}
                className={`absolute left-4 top-4 z-10 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold shadow-lg backdrop-blur transition hover:-translate-y-0.5 ${soundOn ? "bg-ink text-white shadow-ink/25" : "bg-white/85 text-ink shadow-black/10"}`}
                aria-pressed={soundOn}
              >
                {soundOn ? (
                  <>
                    <span className="flex h-3.5 items-end gap-[2px]">
                      {[0, 1, 2].map((k) => (
                        <span key={k} className="eq-bar w-[3px] rounded-full bg-amber-300" style={{ animationDelay: `${k * 0.15}s` }} />
                      ))}
                    </span>
                    आवाज़ बंद करें
                  </>
                ) : (
                  <>
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-70" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-saffron" />
                    </span>
                    🔊 दुकान की आवाज़ सुनिए
                  </>
                )}
              </button>
              <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700 max-md:hidden" aria-hidden>
                <path ref={leader} fill="none" stroke="#0b3d2e" strokeOpacity="0.55" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" className="leader-flow" />
                <circle ref={leaderDot} r="14" fill="none" stroke="#ea580c" strokeWidth="2.5" className="leader-ring" />
              </svg>
              <div ref={overlay} className="pointer-events-none absolute inset-0" />

              {/* the app, zoomed out of his hand */}
              <div ref={card} className="absolute bottom-6 right-6 hidden w-[230px] md:block">
                <PhoneCard entries={entries} total={total} listening={listening} transcript={transcript} reply={reply} fresh={fresh} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- how ---------------- */}
      <section id="how" className="relative mx-auto max-w-6xl px-6 py-24 sm:px-10">
        <div className="max-w-2xl">
          <div className="text-sm font-bold uppercase tracking-[0.2em] text-saffron">कैसे काम करता है</div>
          <h2 className="mt-3 text-4xl font-extrabold leading-tight text-ink sm:text-5xl">दुकान की भाषा में बना है।</h2>
          <p className="mt-4 text-lg text-stone-600">Built for a counter with a queue in front of it: one tap, one sentence, and the ledger is right.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.t} className="rounded-3xl border border-stone-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-paper text-2xl">{f.icon}</div>
              <h3 className="mt-5 text-2xl font-extrabold text-ink">{f.t}</h3>
              <p className="mt-2 text-base leading-relaxed text-stone-600">{f.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 rounded-[2rem] khata-lines p-8 text-white sm:p-12">
          <div className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">बोलकर देखिए</div>
          <div className="mt-5 flex flex-wrap gap-3">
            {["रमेश को 240 रुपये उधार", "शर्मा जी ने 500 दिए", "पिंकी की मम्मी का कितना बाकी है?", "आज कितना उधार गया?", "सबको WhatsApp पर अलर्ट भेजो", "पिछली एंट्री हटाओ"].map((x) => (
              <span key={x} className="rounded-full bg-white/10 px-4 py-2 text-lg font-semibold ring-1 ring-white/15">
                “{x}”
              </span>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-6">
            <p className="max-w-lg text-xl text-white/80">बही-खाता बंद कीजिए। अगले ग्राहक से पहले हिसाब तैयार।</p>
            <button onClick={onStart} className="rounded-2xl bg-saffron px-7 py-4 text-lg font-extrabold text-white shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-orange-600">
              शुरू करें · Get started →
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-stone-200 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 sm:px-10">
          <Logo size={34} sub="Made for every kirana counter" />
          <span className="text-sm text-stone-500">बोलो, खाता लिख गया।</span>
        </div>
      </footer>
    </div>
  );
}

function PhoneCard({ entries, total, listening, transcript, reply, fresh }) {
  return (
    <div className="phone-tilt rounded-[2.3rem] bg-stone-900 p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-black/10">
      <div className="relative overflow-hidden rounded-[1.9rem] bg-paper">
        <div className="absolute left-1/2 top-1.5 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-stone-900" />
        <div className="khata-lines px-4 pb-4 pt-8 text-white">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70">
            <LogoMark size={16} />
            गुप्ता किराना स्टोर
          </div>
          <div className="mt-1 text-[11px] text-white/60">कुल बाकी</div>
          <div key={total} className="number-pop text-[28px] font-extrabold leading-none">{inr(total)}</div>
        </div>
        <div className="h-[208px] space-y-1.5 overflow-hidden px-2.5 py-2.5">
          {fresh?.kind === "balance" && (
            <div className="entry-in rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200">
              <div className="text-[11px] font-bold text-amber-700">बाकी पूछा</div>
              <div className="flex justify-between text-sm font-extrabold">
                <span>{fresh.name}</span>
                <span>{inr(fresh.amount)}</span>
              </div>
            </div>
          )}
          {entries.map((e) => (
            <div key={e.at + e.name} className={`flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 shadow-sm ${e === fresh ? "entry-in ring-2 ring-emerald-400" : ""}`}>
              <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white ${e.kind === "credit" ? "bg-saffron" : "bg-emerald-600"}`}>{e.name[0]}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold leading-tight">{e.name}</div>
                <div className="truncate text-[10px] text-stone-500">{e.kind === "credit" ? `उधार${e.item ? " · " + e.item : ""}` : "जमा"}</div>
              </div>
              <div className={`text-[13px] font-extrabold ${e.kind === "credit" ? "text-red-600" : "text-emerald-600"}`}>
                {e.kind === "credit" ? "+" : "−"}
                {inr(e.amount)}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-stone-200 bg-white px-3 pb-3 pt-2">
          <div className="mb-2 h-9 text-center text-[12px] leading-tight">
            {listening ? (
              <span className="font-bold text-ink">“{transcript}”</span>
            ) : reply ? (
              <span className="text-emerald-700">🔊 {reply}</span>
            ) : (
              <span className="text-stone-400">माइक दबाकर बोलिए</span>
            )}
          </div>
          <div className="relative mx-auto grid h-12 w-12 place-items-center">
            {listening && <span className="pulse-ring absolute inset-0 rounded-full bg-red-500" />}
            <div className={`relative grid h-12 w-12 place-items-center rounded-full text-white shadow-lg transition-colors ${listening ? "bg-red-500" : "bg-saffron"}`}>
              {listening ? (
                <span className="flex h-4 items-end gap-[3px]">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="eq-bar w-[3px] rounded-full bg-white" style={{ animationDelay: `${i * 0.12}s` }} />
                  ))}
                </span>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
                </svg>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
