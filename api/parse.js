// Vercel serverless function: POST /api/parse
// Turns a spoken Hindi/Hinglish transcript into a structured ledger intent.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { readJson, send } from "./_lib/http.js";
import { sarvamFetch, hasSarvam } from "./_lib/sarvam.js";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

const ParseSchema = z.object({
  intent: z.enum([
    "credit",
    "payment",
    "balance_query",
    "today_total",
    "undo",
    "edit_amount",
    "remind_all",
    "remind_one",
    "show_calendar",
    "import_old",
    "items_report",
    "unknown",
  ]),
  customer_name_spoken: z.string().nullable(),
  matched_customer_id: z.string().nullable(),
  items: z.array(z.object({ name: z.string(), qty: z.string().nullable(), unit: z.string().nullable(), price: z.number().nullable() })),
  amount: z.number().nullable(),
  confidence: z.number(),
});

const SYSTEM = `You parse what an Indian kirana (grocery) shop owner says into a credit-ledger action.
The speech is Hindi, Hinglish, English, Marathi or Kannada (often mixed), transcribed by speech recognition or typed with Wispr Flow, in Devanagari, Kannada or Latin script. It can contain recognition errors. The owner's chosen language is given; expect it, but accept any of these.

Intents:
- credit: goods given on udhaar / credit ("... ko ... udhaar", "likh do", "khate mein daal do").
- payment: customer paid money ("... ne 200 diye", "... ka 200 jama karo", "... se 200 mile").
- balance_query: asking one customer's balance ("Ramesh ka kitna baaki hai?").
- today_total: asking today's total udhaar ("aaj kitna udhaar gaya?").
- undo: delete the last entry ("galat hai", "cancel", "pichla hatao").
- edit_amount: correct the last amount ("pachanve nahi pachaas" -> amount 50).
- remind_all: send reminders / WhatsApp alerts to everyone ("sabko reminder bhejo", "sabko WhatsApp pe alert bhejo").
- remind_one: send a reminder / WhatsApp alert to one customer ("Ramesh ko alert bhejo", "Ramesh ko WhatsApp karo", "Ramesh ko yaad dilao"). Fill customer_name_spoken.
- show_calendar: open the date-wise calendar ("calendar dikhao", "tarikh wise hisaab").
- import_old: add balances from the old paper khata ("purana khata jodo", "जुने खाते जोडा", "ಹಳೆಯ ಖಾತೆ ಸೇರಿಸಿ", "add my old khata").
- items_report: show what sold / which items went out on credit this month ("is mahine kya bika", "saaman ki report dikhao", "sabse zyada kya gaya", "या महिन्यात काय विकले", "ಈ ತಿಂಗಳ ಸಾಮಾನು ವರದಿ", "items report").
- unknown: anything else.

The same intents in other languages:
- Marathi: "रमेशला 50 रुपये उधार" = credit, "रमेशने 200 दिले" = payment, "रमेशचे किती बाकी आहे?" = balance_query, "आज किती उधार गेले?" = today_total, "मागची नोंद काढा" = undo, "रमेशला व्हॉट्सॲपवर आठवण पाठवा" = remind_one, "सगळ्यांना आठवण पाठवा" = remind_all.
- Kannada: "ರಮೇಶನಿಗೆ 50 ರೂಪಾಯಿ ಸಾಲ" = credit, "ರಮೇಶ್ 200 ಕೊಟ್ಟರು" = payment, "ರಮೇಶ್ ಎಷ್ಟು ಬಾಕಿ ಇದೆ?" = balance_query, "ಇವತ್ತು ಎಷ್ಟು ಸಾಲ ಹೋಯಿತು?" = today_total, "ಹಿಂದಿನ ನಮೂದು ಅಳಿಸಿ" = undo, "ರಮೇಶನಿಗೆ ವಾಟ್ಸಾಪ್ ನೆನಪು ಕಳುಹಿಸಿ" = remind_one, "ಎಲ್ಲರಿಗೂ ನೆನಪು ಕಳುಹಿಸಿ" = remind_all.
- English: "50 rupees credit to Ramesh" = credit, "Ramesh paid 200" = payment, "how much does Ramesh owe?" = balance_query.
Marathi number words: दोनशे = 200, पाचशे चाळीस = 540, पन्नास = 50, पंचावन्न = 55, दीडशे = 150, अडीचशे = 250. Kannada: ಇನ್ನೂರು = 200, ಐನೂರ ನಲವತ್ತು = 540, ಐವತ್ತು = 50, ಸಾವಿರ = 1000.

Amounts: return rupees as a number. Understand Hindi and English number words: "ek sau bees" = 120, "one twenty" = 120, "dedh sau" = 150, "dhai sau" = 250, "sawa sau" = 125, "saadhe teen sau" = 350, "pachanve" = 95, "pachaas" = 50, "pachpan" = 55. Quantities of items (do kilo) are NOT the amount; the amount is the rupee value. If no rupee amount is said, amount is null.

Customer: customer_name_spoken is the person as said, including nicknames, relations and describing words ("Sharma ji ke bete", "doodh wale bhaiya", "baaju wale Shukla ji", "kone wale Gupta ji"); never drop words like "baaju wale" / "बाजू वाले" / "kone wale" / "mandir wale", because they tell two people with the same surname apart, in the script it was said in, without case endings: "रमेशला"/"रमेशने"/"रमेशचे" → "रमेश", "ರಮೇಶನಿಗೆ"/"ರಮೇಶನ" → "ರಮೇಶ". Customer names in the list may be in another script ("ರಮೇಶ" is "रमेश" is "Ramesh"): match across scripts. Match it to the customer list using display names and aliases, allowing for script differences and misspellings; put the id in matched_customer_id only if one customer clearly matches, otherwise null. If two customers could match, return null. Names that differ in their first word are different people even if they rhyme or sound alike ("Chinky ki mummy" is NOT "Pinky ki mummy", "Mahesh" is NOT "Ramesh"): return null for those. Copy customer_name_spoken exactly as said; never replace it with a name from the list.

Items: if no item is said ("Ramesh ko 50 udhaar"), items is an empty array []; never return an item with an empty name. Otherwise list each item separately. name is just the item ("dal", "मैगी", "तेल"), without the quantity or unit; qty is the number as a string ("1", "2", "250") and unit the unit word if said, written in the same script as the transcript ("किलो", "पैकेट", "लीटर" for Hindi; "kilo", "packet" for English/Hinglish; "ಕಿಲೋ" for Kannada). price is that item's rupee price if one is said right after it, otherwise null. "1 kilo dal 120, maggi 15" -> dal price 120, maggi price 15. Item names can be in any language.
Amount with items: amount is the total rupees for the whole entry. If only item prices are said, amount is their sum ("dal 120, maggi 15" -> 135). If one total is said for several items ("dal aur chawal 80 rupaye"), amount is 80 and the item prices are null. If there is one item and one amount, that item's price equals the amount.

confidence (0 to 1): how sure you are about the amount and customer. Lower it when the transcript is garbled, when the amount could be a similar-sounding number (pachaas/pachpan/pachaasi, chaalis/chhiyalis), or when the customer is unclear.`;

let client;

const langName = (l) => ({ hi: "Hindi", en: "English", mr: "Marathi", kn: "Kannada" })[l] || "Hindi";

export async function parseTranscript({ transcript, customers, lang }) {
  client ??= new Anthropic();
  const customerList = (customers || [])
    .map((c) => `${c.id}: ${c.display_name}${c.aliases?.length ? ` (aliases: ${c.aliases.join(", ")})` : ""}`)
    .join("\n");

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(ParseSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Owner's language: ${langName(lang)}\nCustomers:\n${customerList || "(none yet)"}\n\nTranscript: ${transcript}`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`No parse (stop_reason: ${response.stop_reason})`);
  }
  return response.parsed_output;
}

// Sarvam (sarvam-105b) with the same JSON shape, used when there is no Anthropic key.
const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "customer_name_spoken", "matched_customer_id", "items", "amount", "confidence"],
  properties: {
    intent: { type: "string", enum: ["credit", "payment", "balance_query", "today_total", "undo", "edit_amount", "remind_all", "remind_one", "show_calendar", "import_old", "items_report", "unknown"] },
    customer_name_spoken: { type: ["string", "null"] },
    matched_customer_id: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty", "unit", "price"],
        properties: { name: { type: "string" }, qty: { type: ["string", "null"] }, unit: { type: ["string", "null"] }, price: { type: ["number", "null"] } },
      },
    },
    amount: { type: ["number", "null"] },
    confidence: { type: "number" },
  },
};

async function parseWithSarvam({ transcript, customers, lang }) {
  const customerList = (customers || [])
    .map((c) => `${c.id}: ${c.display_name}${c.aliases?.length ? ` (aliases: ${c.aliases.join(", ")})` : ""}`)
    .join("\n");
  const { status, json: j } = await sarvamFetch("https://api.sarvam.ai/v1/chat/completions", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b",
      reasoning_effort: null,
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: "json_schema", json_schema: { name: "ledger_action", schema: JSON_SCHEMA, strict: true } },
      messages: [
        { role: "system", content: SYSTEM + "\nReply with JSON only." },
        { role: "user", content: `Owner's language: ${langName(lang)}\nCustomers:\n${customerList || "(none yet)"}\n\nTranscript: ${transcript}` },
      ],
    }),
  });
  if (status !== 200) throw new Error(`sarvam chat ${status}: ${j.error?.message || "error"}`);
  const content = (j.choices?.[0]?.message?.content || "").replace(/^```(json)?|```$/g, "").trim();
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  return JSON.parse(start >= 0 ? content.slice(start, end + 1) : content);
}

async function parseWithSarvamRetry(body) {
  try {
    return await parseWithSarvam(body);
  } catch (e) {
    console.warn("sarvam parse retry:", e.message);
    return parseWithSarvam(body); // occasional malformed JSON: one retry
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  try {
    const body = await readJson(req);
    if (!body.transcript) return send(res, 400, { error: "transcript required" });
    if (process.env.ANTHROPIC_API_KEY) return send(res, 200, await parseTranscript(body));
    if (hasSarvam()) return send(res, 200, await parseWithSarvamRetry(body));
    return send(res, 501, { error: "No parser key configured; the app uses its on-device parser" });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) console.error("Invalid ANTHROPIC_API_KEY");
    else console.error("parse failed:", err.message);
    return send(res, 502, { error: err.message });
  }
}
