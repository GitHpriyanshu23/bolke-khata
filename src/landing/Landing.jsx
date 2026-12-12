import { useEffect, useRef, useState } from "react";
import { createShopScene, VISITS } from "./shopScene";
import { createSound } from "./sound";
import { Logo, LogoMark } from "../Logo.jsx";
import { WarliScene, WarliPatternDefs, Toran, Kolam } from "./Warli.jsx";

const inr = (n) => "₹" + n.toLocaleString("en-IN");

const SEED = [
  { name: "पिंकी की मम्मी", kind: "credit", amount: 60, item: "दूध", at: 1 },
  { name: "वर्मा आंटी", kind: "payment", amount: 300, at: 0 },
];

// Real things a shopkeeper says to the app, in every language it understands.
const SAYINGS = [
  [
    ["हिन्दी", "रमेश को ढाई सौ उधार लिख दो"],
    ["Hinglish", "Ramesh ko pachas rupaye likh do"],
    ["English", "Sharma ji paid five hundred"],
    ["मराठी", "सुनील भाऊंना दोनशे उधार"],
    ["ಕನ್ನಡ", "ರಮೇಶನಿಗೆ ಎರಡು ಕಿಲೋ ಸಕ್ಕರೆ, ತೊಂಬತ್ತೈದು ರೂಪಾಯಿ"],
    ["Hinglish", "Pinky ki mummy ka kitna baaki hai?"],
    ["हिन्दी", "सबको WhatsApp पर याद दिलाओ"],
  ],
  [
    ["English", "How much credit went out today?"],
    ["हिन्दी", "पचानवे नहीं, पचास"],
    ["मराठी", "वर्मा काकूंनी तीनशे दिले"],
    ["ಕನ್ನಡ", "ಶರ್ಮಾ ಅವರ ಬಾಕಿ ಎಷ್ಟು?"],
    ["Hinglish", "chhotu ki mummy, doodh aur bread, 85"],
    ["हिन्दी", "पिछली एंट्री हटाओ"],
    ["ಕನ್ನಡ", "ಇವತ್ತು ಎಷ್ಟು ಸಾಲ ಹೋಯಿತು?"],
    ["मराठी", "जुने खाते जोडायचे आहे"],
  ],
];
const TAG_TONE = {
  हिन्दी: "bg-orange-100 text-orange-800",
  Hinglish: "bg-rose-100 text-rose-800",
  English: "bg-sky-100 text-sky-800",
  मराठी: "bg-amber-100 text-amber-900",
  ಕನ್ನಡ: "bg-emerald-100 text-emerald-800",
};

// All landing-page words in both languages. The shop itself (bubbles, phone) stays Hindi.
const COPY = {
  hi: {
    nav: [
      ["#how", "कैसे चलता है"],
      ["#langs", "भाषाएँ"],
      ["#old", "पुराना खाता"],
    ],
    openApp: "ऐप खोलें",
    h1a: "बोलो,",
    h1b: "खाता लिख गया।",
    lead: (b) => (
      <>
        दुकानदार बस बोलता है {b}। बोलके खाता पढ़कर सुनाता है, “हाँ” पर लिख लेता है, और बाद में WhatsApp पर UPI लिंक के साथ याद दिला देता है।
      </>
    ),
    start: "डेमो दुकान खोलें",
    how: "कैसे चलता है",
    live: "अभी दुकान पर",
    steps: [
      ["ग्राहक आया", "ग्राहक ने उधार पर सामान माँगा"],
      ["दुकानदार बोला", "दुकानदार ने बोलकर बताया"],
      ["खाते में दर्ज", "पढ़कर सुनाया, पक्का किया, लिख लिया"],
    ],
    captions: [
      ["रमेश जी आटा और तेल ले रहे हैं, पैसे बाद में देंगे।", "दुकानदार ने फ़ोन में बस इतना बोला:", "सुनाकर पक्का किया, और रमेश के खाते में ₹240 जुड़ गए।"],
      ["सुनीता जी पिछला हिसाब चुकाने आईं।", "हाथ में पैसे, मुँह से हिसाब:", "₹500 जमा हुए, बाकी अपने-आप घट गया।"],
      ["छोटू मम्मी के लिए दूध और ब्रेड लेने आया।", "नया नाम? कोई बात नहीं:", "छोटू की मम्मी का खाता खुल गया, ₹85 के साथ।"],
      ["शर्मा जी पूछ रहे हैं कि कितना बाकी है।", "बही पलटने की ज़रूरत नहीं:", "जवाब तुरंत, ₹1,240। कल WhatsApp पर याद भी दिला देगा।"],
    ],
    langsKicker: "कोई फ़ॉर्म नहीं",
    langsTitle: "वैसे ही बोलिए, जैसे काउंटर पर बोलते हैं।",
    langsSub: "हिंदी, हिंग्लिश, English, मराठी या ಕನ್ನಡ। नाम, गिनती, सामान, सब एक वाक्य में। ऐप की भाषा भी आपकी।",
    bandTitle: ["बही में छह काम।", "यहाँ एक वाक्य।"],
    bahi: ["बही निकालो", "सही पन्ना ढूँढो", "नाम लिखो", "सामान और रकम लिखो", "पुराना जोड़ो", "याद दिलाने फ़ोन करो"],
    oneLine: "रमेश को दो किलो चीनी, पंचानवे रुपये",
    stats: [
      ["4", "भाषाएँ, ऐप और आवाज़ दोनों में"],
      ["1", "वाक्य में पूरी एंट्री"],
      ["0", "टाइपिंग, 0 फ़ॉर्म"],
      ["₹0", "सेटअप, बस फ़ोन चाहिए"],
    ],
    howKicker: "तीन कदम",
    howTitle: "बोलिए। सुनिए। भूल जाइए।",
    howSteps: [
      ["बोलिए", "माइक दबाइए और वैसे बोलिए जैसे ग्राहक से बात करते हैं। नाम, सामान, रकम, किसी भी क्रम में।"],
      ["सुनकर “हाँ” कहिए", "हर एंट्री पढ़कर सुनाई जाती है। आप “हाँ” कहें तभी लिखी जाती है, “नहीं, पचास” कहें तो वहीं सुधर जाती है।"],
      ["वसूली अपने-आप", "महीने भर से बाकी? “सबको याद दिलाओ” कहिए, सबको WhatsApp पर UPI लिंक के साथ विनम्र मैसेज।"],
    ],
    guessKicker: "अंदाज़ा नहीं",
    guessTitle: "मिलते-जुलते नाम पर पूछता है, अंदाज़ा नहीं लगाता।",
    guessBody: "गली में पिंकी की मम्मी भी हैं और चिंकी की मम्मी भी। जब आवाज़ से पक्का न हो, बोलके खाता दोनों नाम सामने रखकर पूछता है। गलत खाते में एक रुपया भी नहीं जाता।",
    guessPoints: ["नाम आवाज़ से मिलाता है, लिपि से नहीं: Ramesh, रमेश और ರಮೇಶ एक ही आदमी", "रकम रोज़ से बहुत अलग हो तो दोबारा पूछता है", "हर एंट्री के बाद “वापस लो” का बटन"],
    oldKicker: "पुराना खाता",
    oldTitle: "बरसों की बही, दो मिनट में ऐप में।",
    oldBody: "बही के पन्ने की फ़ोटो लीजिए, Sarvam Vision हाथ की लिखावट पढ़ लेता है। या बस पढ़कर सुना दीजिए। हर नाम और रकम आप जाँचते हैं, फिर एक टैप में सब जुड़ जाता है।",
    oldTags: ["फ़ोटो से", "बोलकर", "पहले जाँच, फिर जोड़"],
    oldFound: "5 नाम मिले · ₹2,595",
    oldAdd: "सब खाते में जोड़ें",
    wisprKicker: "Wispr Flow के साथ",
    wisprTitle: "लैपटॉप पर भी, बोलकर।",
    wisprBody: "Mac या PC पर Fn दबाकर बोलिए, फ़ोन पर Wispr कीबोर्ड से। Wispr Flow शब्द लिखता है, बोलके खाता उन्हें समझकर एंट्री बनाता है, वाक्य पूरा होते ही, बिना Enter दबाए।",
    closeTitle: "बही बंद कीजिए।",
    closeSub: "डेमो दुकान में आठ ग्राहक और महीने भर का हिसाब पहले से भरा है। बस बोलकर देखिए।",
    footTag: "हर किराना काउंटर के लिए, हर भाषा में।",
    footCols: [
      ["ऐप", [["#/app", "ऐप खोलें"], ["#how", "कैसे चलता है"], ["#old", "पुराना खाता जोड़ें"], ["https://github.com/GitHpriyanshu23/bolke-khata", "GitHub"]]],
      ["किससे बना", [[null, "Sarvam Saaras · सुनना"], [null, "Sarvam Bulbul · बोलना"], [null, "Sarvam Vision · बही पढ़ना"], [null, "Wispr Flow · बोलकर टाइप"]]],
    ],
    artNote: "चित्र वारली शैली में बने हैं, महाराष्ट्र के सह्याद्रि की आदिवासी कला।",
    soundOn: "आवाज़ बंद करें",
    soundOff: "दुकान की आवाज़ सुनिए",
  },
  en: {
    nav: [
      ["#how", "How it works"],
      ["#langs", "Languages"],
      ["#old", "Old khata"],
    ],
    openApp: "Open app",
    h1a: "Say it.",
    h1b: "It's in the khata.",
    lead: (b) => (
      <>
        The shopkeeper just says {b}. Bolke Khata reads it back, saves it on a yes, and later reminds the customer on WhatsApp with a UPI link.
      </>
    ),
    start: "Open the demo shop",
    how: "How it works",
    live: "In the shop now",
    steps: [
      ["Customer asks", "A customer asks for goods on credit"],
      ["Owner speaks", "The owner says it out loud"],
      ["Saved", "Read back, confirmed, saved"],
    ],
    captions: [
      ["Ramesh is buying atta and oil, and will pay later.", "The shopkeeper just says into his phone:", "Read back, confirmed, and ₹240 added to Ramesh's khata."],
      ["Sunita ji has come to clear her old balance.", "Cash in hand, the account by voice:", "₹500 recorded, and her balance drops on its own."],
      ["Chotu is picking up milk and bread for his mum.", "A new name? No problem:", "A new khata for Chotu's mum, starting at ₹85."],
      ["Sharma ji wants to know how much he owes.", "No flipping through the bahi:", "Instant answer: ₹1,240. And a WhatsApp reminder tomorrow."],
    ],
    langsKicker: "No forms",
    langsTitle: "Say it the way you'd say it at the counter.",
    langsSub: "Hindi, Hinglish, English, Marathi or Kannada. Name, numbers and items in one sentence. The whole app switches language too.",
    bandTitle: ["Six chores in the bahi.", "One sentence here."],
    bahi: ["Pull out the bahi", "Find the right page", "Write the name", "Write items and amount", "Add up the old total", "Call to remind"],
    oneLine: "रमेश को दो किलो चीनी, पंचानवे रुपये",
    stats: [
      ["4", "languages, in the app and by voice"],
      ["1", "sentence per entry"],
      ["0", "typing, 0 forms"],
      ["₹0", "setup, just a phone"],
    ],
    howKicker: "Three steps",
    howTitle: "Speak. Listen. Forget about it.",
    howSteps: [
      ["Speak", "Tap the mic and talk the way you talk to customers. Name, items, amount, in any order."],
      ["Hear it, say yes", "Every entry is read back. It is saved only when you say yes, and “no, fifty” fixes it on the spot."],
      ["Collections on autopilot", "A month overdue? Say “remind everyone” and each customer gets a polite WhatsApp with your UPI link."],
    ],
    guessKicker: "No guessing",
    guessTitle: "When two names sound alike, it asks. It never guesses.",
    guessBody: "There's a Pinky ki mummy and a Chinky ki mummy on the same street. When the voice match isn't certain, Bolke Khata shows both names and asks. Not one rupee goes to the wrong khata.",
    guessPoints: ["Matches names by sound, not script: Ramesh, रमेश and ರಮೇಶ are one person", "Asks again when an amount is far from the usual", "An undo button after every entry"],
    oldKicker: "Old khata",
    oldTitle: "Years of the paper bahi, in the app in two minutes.",
    oldBody: "Photograph a page and Sarvam Vision reads the handwriting. Or just read it out loud. You check every name and amount, then one tap adds them all.",
    oldTags: ["From a photo", "By voice", "Check first, then add"],
    oldFound: "5 names found · ₹2,595",
    oldAdd: "Add all to the khata",
    wisprKicker: "With Wispr Flow",
    wisprTitle: "On a laptop too, by voice.",
    wisprBody: "Hold Fn on a Mac or PC, or use the Wispr keyboard on a phone. Wispr Flow writes the words, Bolke Khata understands them and makes the entry the moment the sentence ends, no Enter needed.",
    closeTitle: "Close the paper bahi.",
    closeSub: "The demo shop already has eight customers and a month of entries. Just start talking.",
    footTag: "For every kirana counter, in every language.",
    footCols: [
      ["App", [["#/app", "Open app"], ["#how", "How it works"], ["#old", "Import an old khata"], ["https://github.com/GitHpriyanshu23/bolke-khata", "GitHub"]]],
      ["Built with", [[null, "Sarvam Saaras · listening"], [null, "Sarvam Bulbul · speaking"], [null, "Sarvam Vision · reading the bahi"], [null, "Wispr Flow · voice typing"]]],
    ],
    artNote: "Illustrations in the Warli style, the tribal art of Maharashtra's Sahyadri hills.",
    soundOn: "Sound on · mute",
    soundOff: "Hear the shop",
  },
};
// Small caps-style labels: letter-spacing suits English but breaks Hindi letters apart.
const kicker = (lang) => (lang === "en" ? "uppercase tracking-[0.18em] text-[12px]" : "text-sm");

function Kicker({ lang, n, children, light }) {
  return (
    <div className={`flex items-center gap-3 font-bold ${light ? "text-amber-300" : "text-saffron"} ${kicker(lang)}`}>
      <span className={`tabular font-mono text-xs ${light ? "text-white/40" : "text-stone-400"}`}>{n}</span>
      <span className={`h-px w-8 ${light ? "bg-white/25" : "bg-stone-300"}`} />
      {children}
    </div>
  );
}

// The hackathon badge, as on the SCALER × Wispr Flow event page; links there.
function BharatBadge({ className = "" }) {
  return (
    <a
      href="https://hackos.scaler.com/wispr/"
      target="_blank"
      rel="noreferrer"
      aria-label="Built for Bharat: SCALER × Wispr Flow hackathon"
      className={`inline-flex items-center gap-3 rounded-full border border-stone-200 bg-white py-1.5 pr-4 pl-1.5 text-stone-900 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${className}`}
    >
      <span className="rounded-full bg-[#151515] px-4 py-1.5 text-[15px] font-semibold whitespace-nowrap text-white">Built for Bharat</span>
      <span className="flex items-center gap-1.5">
        <span className="font-[Arial,Helvetica,sans-serif] text-[19px] leading-none font-black tracking-[0.01em]">SCALER</span>
        <ScalerMark />
      </span>
      <span className="text-sm text-stone-400">×</span>
      <span className="flex items-center gap-2">
        <WisprGlyph className="h-6 w-6" />
        <span className="text-[16px] font-semibold whitespace-nowrap">Wispr Flow</span>
      </span>
    </a>
  );
}

// Scaler's blue cube mark.
const ScalerMark = () => (
  <svg viewBox="0 0 20 20" className="h-[17px] w-[17px]" aria-hidden>
    <path d="M7 2h11v11h-4V6H7z" fill="#1c49e0" />
    <path d="M2 7h11v11H2z" fill="none" stroke="#1c49e0" strokeWidth="2.4" />
    <path d="M2 18l5-5" stroke="#1c49e0" strokeWidth="2.4" />
  </svg>
);

function Marquee({ items, reverse }) {
  const row = items.map(([tag, text], k) => (
    <span key={k} className="flex shrink-0 items-center gap-3 rounded-full border border-stone-200 bg-white py-2 pr-5 pl-2 shadow-[0_1px_0_rgba(0,0,0,0.03)]">
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TAG_TONE[tag]}`}>{tag}</span>
      <span className="text-[17px] font-semibold whitespace-nowrap text-stone-800">“{text}”</span>
    </span>
  ));
  return (
    <div className="marquee-mask overflow-hidden">
      <div className={`marquee flex w-max gap-3 py-1.5 ${reverse ? "marquee-rev" : ""}`}>
        {row}
        <span className="contents" aria-hidden>
          {row}
        </span>
      </div>
    </div>
  );
}

const WisprGlyph = ({ className = "h-5 w-5" }) => (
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

export default function Landing({ onStart }) {
  const host = useRef(null);
  const overlay = useRef(null);
  const leader = useRef(null);
  const leaderDot = useRef(null);
  const card = useRef(null);
  const [lang, setLang] = useState(() => (localStorage.getItem("bk-landing-lang") === "en" ? "en" : "hi"));
  const t = COPY[lang];
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("bk-landing-lang", lang);
  }, [lang]);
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
  const caption = t.captions[visit];
  const display = lang === "en" ? "font-display tracking-[-0.02em]" : "font-display";

  return (
    <div className="min-h-dvh bg-[#faf7f0] text-stone-900">
      {/* ---------------- nav ---------------- */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#faf7f0]/85 backdrop-blur-md">
        <nav className="mx-auto flex max-w-[1400px] items-center gap-6 px-5 py-3 sm:px-8">
          <a href="#/" aria-label="Bolke Khata">
            <Logo size={36} sub={null} />
          </a>
          <div className="hidden items-center gap-6 text-[15px] font-semibold text-stone-600 md:flex">
            {t.nav.map(([href, label]) => (
              <a key={href} href={href} className="transition hover:text-ink">
                {label}
              </a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div role="group" aria-label="Language" className="flex rounded-full border border-stone-300 bg-white p-0.5 text-sm font-bold">
              {[
                ["hi", "हिंदी"],
                ["en", "EN"],
              ].map(([code, label]) => (
                <button key={code} onClick={() => setLang(code)} aria-pressed={lang === code} className={`rounded-full px-3 py-1 transition ${lang === code ? "bg-stone-900 text-white" : "text-stone-600 hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>
            <button onClick={onStart} className="hidden rounded-full bg-ink px-4 py-2 text-sm font-bold whitespace-nowrap text-white transition hover:bg-stone-900 sm:block">
              {t.openApp} →
            </button>
          </div>
        </nav>
      </header>

      {/* ---------------- hero ---------------- */}
      <section className="relative">
        <div className="relative mx-auto grid max-w-[1400px] grid-cols-1 lg:min-h-[calc(100dvh-62px)] lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          <div className="flex flex-col justify-center px-5 pt-10 pb-10 sm:px-8 lg:py-12 lg:pr-4">
            <BharatBadge className="self-start" />
            <h1 className={`mt-7 text-ink ${display} ${lang === "en" ? "text-[clamp(2.7rem,5vw,4.6rem)] leading-[1.02]" : "text-[clamp(3.1rem,6.4vw,5.8rem)] leading-[1.06]"}`}>
              {t.h1a}
              <br />
              <span className="relative inline-block whitespace-nowrap">
                {t.h1b}
                <svg className="absolute -bottom-1 left-0 w-full text-saffron" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 10 C 80 2, 200 2, 298 8" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" className="draw-line" />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-[34rem] text-[19px] leading-relaxed text-stone-600">{t.lead(<b className="font-semibold text-stone-900">“रमेश को 240 रुपये उधार”</b>)}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button onClick={onStart} className="group inline-flex items-center gap-3 rounded-full bg-ink py-3.5 pr-3.5 pl-7 text-[17px] font-bold text-white shadow-[0_14px_30px_-14px_rgba(11,61,46,0.8)] transition hover:-translate-y-0.5">
                {t.start}
                <span className="grid h-8 w-8 place-items-center rounded-full bg-saffron transition group-hover:translate-x-0.5">→</span>
              </button>
              <a href="#how" className="rounded-full border border-stone-300 bg-white px-6 py-3.5 text-[17px] font-semibold text-stone-800 transition hover:border-stone-400">
                {t.how}
              </a>
            </div>

            {/* live caption, in sync with the shop */}
            <div className="mt-10 max-w-[34rem] border-t border-stone-300/70 pt-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-stone-500">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                </span>
                <span className={kicker(lang)}>{t.live}</span>
                <span className="ml-auto font-semibold text-stone-400">{v.name}</span>
              </div>
              <ol className="flex gap-1.5">
                {t.steps.map(([name], k) => {
                  const n = k + 1;
                  return (
                    <li key={n} className="flex-1">
                      <div className={`h-1 rounded-full transition-colors duration-500 ${step >= n ? "bg-ink" : "bg-stone-200"}`} />
                      <div className={`mt-1.5 text-[13px] font-bold transition-colors ${step === n ? "text-ink" : "text-stone-400"}`}>{name}</div>
                    </li>
                  );
                })}
              </ol>
              <div key={`${visit}-${step}-${lang}`} className="caption-in mt-3 min-h-[3.2rem] text-[17px] leading-snug text-stone-700">
                {step <= 1 && caption[0]}
                {step === 2 && (
                  <>
                    {caption[1]} <b className="text-saffron">“{v.say}”</b>
                  </>
                )}
                {step === 3 && caption[2]}
              </div>
            </div>
          </div>

          {/* right: the shop */}
          <div className="relative h-[440px] sm:h-[560px] lg:h-auto">
            <div className="shop-sky absolute inset-3 overflow-hidden rounded-[2rem] lg:inset-y-5 lg:right-5 lg:left-0">
              <div className="absolute -top-10 -right-10 h-56 w-56 rounded-full bg-amber-200/70 blur-3xl" />
              <div className="absolute top-16 left-10 h-10 w-28 rounded-full bg-white/70 blur-md" />
              <div className="absolute top-8 left-1/2 h-8 w-20 rounded-full bg-white/60 blur-md" />
              <div ref={host} className="absolute inset-0" />
              <button
                onClick={toggleSound}
                className={`absolute top-4 left-4 z-10 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold shadow-lg backdrop-blur transition hover:-translate-y-0.5 ${soundOn ? "bg-ink text-white shadow-ink/25" : "bg-white/85 text-ink shadow-black/10"}`}
                aria-pressed={soundOn}
              >
                {soundOn ? (
                  <>
                    <span className="flex h-3.5 items-end gap-[2px]">
                      {[0, 1, 2].map((k) => (
                        <span key={k} className="eq-bar w-[3px] rounded-full bg-amber-300" style={{ animationDelay: `${k * 0.15}s` }} />
                      ))}
                    </span>
                    {t.soundOn}
                  </>
                ) : (
                  <>
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-70" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-saffron" />
                    </span>
                    {t.soundOff}
                  </>
                )}
              </button>
              <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700 max-md:hidden" aria-hidden>
                <path ref={leader} fill="none" stroke="#0b3d2e" strokeOpacity="0.55" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" className="leader-flow" />
                <circle ref={leaderDot} r="14" fill="none" stroke="#ea580c" strokeWidth="2.5" className="leader-ring" />
              </svg>
              <div ref={overlay} className="pointer-events-none absolute inset-0" />

              {/* the app, zoomed out of his hand */}
              <div ref={card} className="absolute right-6 bottom-6 hidden w-[230px] md:block">
                <PhoneCard entries={entries} total={total} listening={listening} transcript={transcript} reply={reply} fresh={fresh} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- languages marquee ---------------- */}
      <section id="langs" className="scroll-mt-16 border-t border-stone-200/80 py-20">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
          <Kicker lang={lang} n="01">
            {t.langsKicker}
          </Kicker>
          <div className="mt-4 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <h2 className={`text-[clamp(2rem,4vw,3.4rem)] leading-[1.1] text-ink ${display}`}>{t.langsTitle}</h2>
            <p className="max-w-md text-lg leading-relaxed text-stone-600 lg:justify-self-end">{t.langsSub}</p>
          </div>
        </div>
        <div className="mt-10 space-y-3">
          <Marquee items={SAYINGS[0]} />
          <Marquee items={SAYINGS[1]} reverse />
        </div>
      </section>

      {/* ---------------- contrast band ---------------- */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className={`text-[clamp(2rem,4vw,3.4rem)] leading-[1.12] ${display}`}>
              <span className="text-white/45">{t.bandTitle[0]}</span>
              <br />
              {t.bandTitle[1]}
            </h2>
            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8">
              {t.stats.map(([n, label]) => (
                <div key={label} className="border-t border-white/15 pt-4">
                  <div className={`text-5xl text-amber-300 ${display}`}>{n}</div>
                  <div className="mt-2 text-[15px] leading-snug text-white/70">{label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center gap-6">
            <ol className="rounded-3xl bg-white/[0.04] p-6 ring-1 ring-white/10">
              {t.bahi.map((x, k) => (
                <li key={x} className="flex items-center gap-4 border-b border-white/[0.07] py-2.5 text-[17px] text-white/50 last:border-0">
                  <span className="tabular w-6 font-mono text-xs text-white/30">{String(k + 1).padStart(2, "0")}</span>
                  <span className="line-through decoration-white/25">{x}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-4 rounded-3xl bg-[#faf7f0] p-5 text-stone-900 shadow-2xl shadow-black/30">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-saffron text-white">
                <MicIcon />
              </span>
              <span className="text-[19px] leading-snug font-bold">“{t.oneLine}”</span>
              <span className="ml-auto hidden rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800 sm:block">✓ ₹95</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- how ---------------- */}
      <section id="how" className="mx-auto max-w-[1400px] scroll-mt-16 px-5 py-24 sm:px-8">
        <Kicker lang={lang} n="02">
          {t.howKicker}
        </Kicker>
        <h2 className={`mt-4 max-w-3xl text-[clamp(2rem,4vw,3.4rem)] leading-[1.1] text-ink ${display}`}>{t.howTitle}</h2>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {t.howSteps.map(([title, desc], k) => (
            <article key={title} className="flex flex-col rounded-[1.75rem] border border-stone-200 bg-white p-6">
              <div className="flex h-[210px] items-center justify-center rounded-2xl bg-[#f3eee4] p-4">{[<SnipSpeak key="a" />, <SnipConfirm key="b" />, <SnipWhatsApp key="c" />][k]}</div>
              <div className="mt-6 flex items-baseline gap-3">
                <span className="tabular font-mono text-sm text-stone-400">0{k + 1}</span>
                <h3 className="text-2xl font-extrabold text-ink">{title}</h3>
              </div>
              <p className="mt-2 text-[16px] leading-relaxed text-stone-600">{desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------- never guesses ---------------- */}
      <section className="border-y border-stone-200/80 bg-white">
        <div className="mx-auto grid max-w-[1400px] items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2">
          <div>
            <Kicker lang={lang} n="03">
              {t.guessKicker}
            </Kicker>
            <h2 className={`mt-4 text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.12] text-ink ${display}`}>{t.guessTitle}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-stone-600">{t.guessBody}</p>
            <ul className="mt-7 space-y-3">
              {t.guessPoints.map((x) => (
                <li key={x} className="flex gap-3 text-[16px] text-stone-700">
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-bold text-white">✓</span>
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <SnipChoice />
        </div>
      </section>

      {/* ---------------- old khata ---------------- */}
      <section id="old" className="mx-auto max-w-[1400px] scroll-mt-16 px-5 py-24 sm:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Kicker lang={lang} n="04">
              {t.oldKicker}
            </Kicker>
            <h2 className={`mt-4 text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.12] text-ink ${display}`}>{t.oldTitle}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-stone-600">{t.oldBody}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {t.oldTags.map((x) => (
                <span key={x} className="rounded-full border border-stone-300 bg-white px-4 py-1.5 text-sm font-semibold text-stone-700">
                  {x}
                </span>
              ))}
            </div>
          </div>
          <SnipImport found={t.oldFound} add={t.oldAdd} />
        </div>
      </section>

      {/* ---------------- wispr ---------------- */}
      <section className="mx-auto max-w-[1400px] px-5 pb-24 sm:px-8">
        <div className="grid items-center gap-10 rounded-[2rem] bg-stone-900 p-8 text-white sm:p-12 lg:grid-cols-2">
          <div>
            <Kicker lang={lang} n="05" light>
              {t.wisprKicker}
            </Kicker>
            <h2 className={`mt-4 text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.12] ${display}`}>{t.wisprTitle}</h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70">{t.wisprBody}</p>
          </div>
          <SnipWispr />
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="relative overflow-hidden border-t border-stone-200/80">
        <Toran className="h-[54px] w-full" count={52} />
        <div className="mx-auto max-w-[1400px] px-5 pt-14 pb-24 text-center sm:px-8">
          <h2 className={`text-[clamp(2.6rem,6vw,5rem)] leading-[1.05] text-ink ${display}`}>{t.closeTitle}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-stone-600">{t.closeSub}</p>
          <button onClick={onStart} className="group mt-9 inline-flex items-center gap-3 rounded-full bg-ink py-3.5 pr-3.5 pl-7 text-[17px] font-bold text-white shadow-[0_14px_30px_-14px_rgba(11,61,46,0.8)] transition hover:-translate-y-0.5">
            {t.start}
            <span className="grid h-8 w-8 place-items-center rounded-full bg-saffron transition group-hover:translate-x-0.5">→</span>
          </button>
        </div>
      </section>

      {/* ---------------- footer ---------------- */}
      <footer className="warli-ground relative overflow-hidden text-[#fbf3e4]">
        <div className="mx-auto max-w-[1400px] px-5 pt-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-3">
                <LogoMark size={40} />
                <div className="text-xl font-extrabold">बोलके खाता</div>
              </div>
              <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-[#fbf3e4]/80">{t.footTag}</p>
              <BharatBadge className="mt-6" />
            </div>
            {t.footCols.map(([head, links]) => (
              <div key={head}>
                <div className={`font-bold text-[#fbf3e4]/55 ${kicker(lang)}`}>{head}</div>
                <ul className="mt-4 space-y-2.5 text-[16px]">
                  {links.map(([href, label]) => (
                    <li key={label}>
                      {href ? (
                        <a href={href} className="underline-offset-4 hover:underline" {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                          {label}
                        </a>
                      ) : (
                        <span className="text-[#fbf3e4]/85">{label}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <WarliScene className="mt-14 h-auto w-full" />
        </div>
        {/* the name, filled with Warli figures */}
        <svg viewBox="0 0 1400 300" className="block h-auto w-full" role="img" aria-label="बोलके खाता">
          <WarliPatternDefs id="warli-fill" />
          <text x="700" y="232" textAnchor="middle" className="font-display" fontSize="270" fill="url(#warli-fill)" stroke="#fbf3e4" strokeWidth="2" paintOrder="stroke">
            बोलके खाता
          </text>
        </svg>
        <Kolam className="block h-7 w-full opacity-80" />
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm text-[#fbf3e4]/60 sm:px-8">
          <span>© 2026 Bolke Khata</span>
          <span>{t.artNote}</span>
        </div>
      </footer>
    </div>
  );
}

const MicIcon = ({ className = "h-5 w-5" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
  </svg>
);

// ---- small, real pieces of the app's own UI ----
function SnipSpeak() {
  return (
    <div className="w-full max-w-[290px] rounded-3xl bg-ink p-5 text-white shadow-xl shadow-ink/20">
      <div className="text-center text-xs font-semibold text-emerald-200/80">सुन रहे हैं…</div>
      <div className="mt-3 flex h-10 items-center justify-center gap-[3px]">
        {Array.from({ length: 22 }, (_, i) => (
          <span key={i} className="wave-bar w-[4px] rounded-full bg-amber-300" style={{ animationDelay: `${(i % 7) * 0.09}s`, height: `${10 + Math.sin((i / 21) * Math.PI) * 26}px` }} />
        ))}
      </div>
      <div className="mt-3 text-center text-[17px] leading-snug font-bold">“रमेश को दो किलो चीनी, पंचानवे रुपये”</div>
    </div>
  );
}

function SnipConfirm() {
  return (
    <div className="w-full max-w-[290px] overflow-hidden rounded-3xl bg-white shadow-xl shadow-stone-900/10 ring-1 ring-stone-100">
      <div className="p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-orange-100 font-extrabold text-orange-800">र</span>
          <div className="flex-1">
            <div className="text-[11px] font-extrabold text-amber-700">उधार लिखना है</div>
            <div className="text-lg font-extrabold">रमेश</div>
          </div>
          <div className="text-3xl font-black">₹95</div>
        </div>
        <span className="mt-2 inline-block rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-700">चीनी 2 किलो</span>
      </div>
      <div className="grid grid-cols-2 gap-2 px-3 pb-3">
        <span className="rounded-2xl bg-emerald-600 py-2.5 text-center font-bold text-white">✓ हाँ</span>
        <span className="rounded-2xl bg-red-50 py-2.5 text-center font-bold text-red-700">✕ नहीं</span>
      </div>
    </div>
  );
}

function SnipWhatsApp() {
  return (
    <div className="w-full max-w-[290px] rounded-3xl bg-[#e9dfd3] p-3 shadow-xl shadow-stone-900/10">
      <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-[13px] leading-snug text-stone-800 shadow-sm">
        नमस्ते रमेश जी 🙏 गुप्ता किराना स्टोर में आपका <b>₹437</b> बाकी है।
        <div className="mt-1.5 rounded-lg bg-white/70 px-2 py-1.5 text-[12px] font-semibold text-[#027eb5]">upi://pay?pa=guptakirana@upi&amp;am=437</div>
        <div className="mt-1 text-right text-[10px] text-stone-500">10:42 ✓✓</div>
      </div>
    </div>
  );
}

function SnipChoice() {
  return (
    <div className="mx-auto w-full max-w-[400px] rounded-[2rem] bg-[#f3eee4] p-6">
      <div className="rounded-2xl bg-white px-4 py-3 text-[15px] text-stone-500 shadow-sm">
        🎙 “<b className="text-stone-800">पिंकी की मम्मी को साठ रुपये</b>”
      </div>
      <div className="mt-4 overflow-hidden rounded-3xl bg-white p-4 shadow-xl shadow-stone-900/10">
        <div className="pb-3 text-center text-lg font-bold">किसके खाते में? पिंकी की मम्मी या चिंकी की मम्मी?</div>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["पिंकी की मम्मी", "बाकी ₹424"],
            ["चिंकी की मम्मी", "बाकी ₹180"],
          ].map(([n, sub]) => (
            <span key={n} className="flex flex-col items-center rounded-2xl bg-amber-50 px-2 py-3 ring-1 ring-amber-200">
              <span className="font-bold text-amber-900">{n}</span>
              <span className="text-xs text-amber-900/70">{sub}</span>
            </span>
          ))}
        </div>
        <span className="mt-2 block rounded-2xl bg-stone-100 py-2.5 text-center text-sm font-bold text-stone-500">+ नया ग्राहक</span>
      </div>
    </div>
  );
}

function SnipImport({ found, add }) {
  const rows = [
    ["रमेश", "540"],
    ["पिंकी की मम्मी", "230"],
    ["सुनील भाऊ", "640"],
    ["दूध वाले भैया", "85"],
    ["गणेश काका", "1100"],
  ];
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto_1fr]">
      {/* a page from the paper bahi */}
      <div className="bahi-page -rotate-2 rounded-xl p-5 pl-12 font-hand text-[22px] leading-[42px] text-[#1d2b6b] shadow-xl shadow-stone-900/15">
        <div className="text-[18px] text-[#9a3b1b]">उधारी — दिसंबर</div>
        {rows.map(([n, a]) => (
          <div key={n} className="flex justify-between gap-4">
            <span>{n}</span>
            <span>{a}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-center text-3xl text-saffron sm:flex-col">
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-stone-500 shadow-sm">Sarvam Vision</span>
        <span className="mx-2 sm:mx-0 sm:mt-2 sm:text-center">→</span>
      </div>
      <div className="rounded-3xl bg-white p-3 shadow-xl shadow-stone-900/10 ring-1 ring-stone-100">
        <div className="px-2 pt-1 pb-2 text-xs font-bold text-stone-500">{found}</div>
        {rows.map(([n, a], k) => (
          <div key={n} className="flex items-center justify-between border-b border-stone-100 px-2 py-1.5 text-[15px] last:border-0">
            <span>
              <b>{n}</b>
              <span className={`ml-1.5 text-[11px] font-semibold ${k === 2 || k === 4 ? "text-amber-700" : "text-emerald-700"}`}>{k === 2 || k === 4 ? "+ नया" : "✓"}</span>
            </span>
            <span className="tabular font-extrabold">₹{a}</span>
          </div>
        ))}
        <div className="mt-2 rounded-2xl bg-emerald-600 py-2.5 text-center text-sm font-bold text-white">✓ {add}</div>
      </div>
    </div>
  );
}

function SnipWispr() {
  return (
    <div className="rounded-3xl bg-[#232220] p-4 ring-1 ring-white/10">
      <div className="flex items-center gap-2 pb-3 text-sm font-bold">
        <WisprGlyph /> Wispr Flow से बोलिए
        <span className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-white/50">
          <kbd className="rounded-md border border-white/20 bg-white/5 px-1.5 py-0.5 font-sans">fn</kbd> दबाकर बोलिए
        </span>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 rounded-2xl bg-white px-4 py-3 text-[16px] text-stone-900">
          <span className="typing">वर्मा आंटी ने तीन सौ दिए</span>
        </div>
        <span className="grid w-12 place-items-center rounded-2xl bg-saffron text-white">→</span>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-600/15 px-4 py-3 text-[15px] text-emerald-200 ring-1 ring-emerald-500/30">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-xs text-white">✓</span>
        वर्मा आंटी — ₹300 जमा लिख दिए
      </div>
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
