// The story the landing-page shop plays on a loop. Shared by the scene and by
// scripts/make-voices.mjs, which turns every line into an mp3 in public/sounds once.
export const KEEPER_VOICE = "rahul";
export const APP_VOICE = "priya";
export const LINES = ["ask", "later", "say", "reply", "confirm", "bye"];
export const clipName = (i, field) => `/sounds/v${i}-${field}.mp3`;

export const VISITS = [
  {
    name: "रमेश",
    voice: "amit",
    look: { skin: "#c68863", top: "#3a6ea5", bottom: "#e8e2d4", hair: "#1f1a17", kurta: true, mustache: true },
    ask: "भैया, दो किलो आटा और एक तेल देना",
    later: "खाते में लिख लेना",
    say: "रमेश को 240 रुपये उधार",
    reply: "रमेश, ₹240 उधार, आटा और तेल। सही है?",
    confirm: "हाँ",
    bye: "धन्यवाद भैया!",
    entry: { name: "रमेश", kind: "credit", amount: 240, item: "आटा, तेल" },
    bag: true,
  },
  {
    name: "सुनीता जी",
    voice: "pooja",
    look: { skin: "#b97a56", top: "#d63384", bottom: "#d63384", hair: "#15110f", dress: true, accent: "#ffd166", bun: true },
    ask: "पिछला हिसाब, ये लो 500 रुपये",
    say: "सुनीता जी से 500 रुपये मिले",
    reply: "सुनीता जी, ₹500 जमा। सही है?",
    confirm: "हाँ",
    bye: "चलती हूँ भैया",
    entry: { name: "सुनीता जी", kind: "payment", amount: 500 },
    cash: true,
  },
  {
    name: "छोटू",
    voice: "aayan",
    look: { skin: "#d39a72", top: "#ffb703", bottom: "#355070", hair: "#2b2118", scale: 0.68 },
    ask: "मम्मी ने दूध और ब्रेड मंगाई है",
    say: "छोटू की मम्मी को 85 उधार",
    reply: "छोटू की मम्मी, ₹85 उधार। सही है?",
    confirm: "हाँ",
    bye: "बाय अंकल!",
    entry: { name: "छोटू की मम्मी", kind: "credit", amount: 85, item: "दूध, ब्रेड" },
    bag: true,
  },
  {
    name: "शर्मा जी",
    voice: "ratan",
    look: { skin: "#c99572", top: "#f8f4ea", bottom: "#f8f4ea", hair: "#d9d4cc", kurta: true, glasses: true, cap: "#f8f4ea" },
    ask: "मेरा कितना बाकी है, बताना ज़रा",
    say: "शर्मा जी का कितना बाकी है?",
    reply: "शर्मा जी पर ₹1,240 बाकी है।",
    bye: "ठीक है, कल देता हूँ",
    entry: { name: "शर्मा जी", kind: "balance", amount: 1240 },
  },
];

