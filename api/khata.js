// POST /api/khata — turns an old paper khata into a list of { name, amount } to check before saving.
//   { text, lang }               a page read aloud (transcript)  → Sarvam's model pulls out the list
//   { image, mime, lang }         a photo of a page (base64)      → Sarvam Vision reads the handwriting,
//                                                                  then the same model pulls out the list
// Answers { rows: [{ name, amount }], text }. With no Sarvam key it answers 501 and the app
// falls back to its on-device list reader (voice only).
import { readJson, send } from "./_lib/http.js";
import { sarvamFetch, hasSarvam } from "./_lib/sarvam.js";


const DOC = "https://api.sarvam.ai/doc-ai/v1/job";
const LANG = { hi: "hi-IN", en: "en-IN", mr: "mr-IN", kn: "kn-IN" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every piece of text in the results, in order, whatever shape the JSON has.
function collectText(node, out = []) {
  if (!node) return out;
  if (typeof node === "string") return out;
  if (Array.isArray(node)) {
    node.forEach((n) => collectText(n, out));
    return out;
  }
  if (typeof node === "object") {
    for (const k of ["text", "markdown", "content", "md"]) if (typeof node[k] === "string" && node[k].trim()) out.push(node[k].trim());
    for (const [k, v] of Object.entries(node)) if (typeof v === "object" && !["bbox", "bounding_box", "polygon"].includes(k)) collectText(v, out);
  }
  return out;
}

async function readPage(image, mime, lang) {
  const form = new FormData();
  const ext = mime === "image/png" ? "png" : "jpg";
  form.append("file", new Blob([Buffer.from(image, "base64")], { type: mime || "image/jpeg" }), `page.${ext}`);
  form.append("language", LANG[lang] || "hi-IN");
  form.append("content_type", "handwritten");
  form.append("output_format", "md");
  const job = await sarvamFetch(`${DOC}/parse`, { body: form });
  if (job.status >= 300 || !job.json.job_id) throw new Error(`doc-ai ${job.status}: ${job.json.error?.message || job.json.detail || job.json.message || "no job"}`);
  const id = job.json.job_id;
  const keyIndex = job.keyIndex;

  const deadline = Date.now() + 50000;
  let status = job.json.status;
  while (!["completed", "partially_completed", "failed", "rejected"].includes(status)) {
    if (Date.now() > deadline) throw new Error("doc-ai timeout");
    await sleep(1500);
    const st = await sarvamFetch(`${DOC}/${id}/status`, { method: "GET", keyIndex });
    status = st.json.status || st.json.job_state || status;
  }
  if (status === "failed" || status === "rejected") throw new Error(`doc-ai job ${status}`);
  const res = await sarvamFetch(`${DOC}/${id}/results`, { method: "GET", keyIndex });
  if (res.status >= 300) throw new Error(`doc-ai results ${res.status}`);
  return [...new Set(collectText(res.json))].join("\n");
}

const LIST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["rows"],
  properties: {
    rows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "amount"],
        properties: { name: { type: "string" }, amount: { type: "number" } },
      },
    },
  },
};

const SYSTEM = `You read an Indian kirana shop's old credit notebook (khata / bahi / vahi) and list how much each customer still owes.
The text is either a shop owner reading the notebook aloud (speech recognition output) or handwriting read from a photo, in Hindi, Marathi, Kannada, English or a mix, in any script. It can contain recognition errors, dates, item names, crossed-out lines and page headers.
Return one row per customer with the amount still due in rupees (a number). Rules:
- Keep the name exactly as written or said, including nicknames and relations ("Pinky ki mummy", "दूध वाले भैया"). Drop case endings ("रमेशला" → "रमेश", "ರಮೇಶನಿಗೆ" → "ರಮೇಶ").
- Understand number words in Hindi, Marathi, Kannada and English ("पाँच सौ चालीस", "पाचशे चाळीस", "ಐನೂರ ನಲವತ್ತು", "five forty" → 540).
- If a customer has several lines (items, then a total), use the total due. If a payment is written against them (जमा / दिए / paid), subtract it.
- Skip dates, page numbers, headings and lines without a person.
- Never invent a customer or an amount. If nothing is readable, return an empty list.
Reply with JSON only.`;

async function extractRows(text, lang) {
  const { status, json: j } = await sarvamFetch("https://api.sarvam.ai/v1/chat/completions", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b",
      reasoning_effort: null,
      temperature: 0.1,
      max_tokens: 1500,
      response_format: { type: "json_schema", json_schema: { name: "old_khata", schema: LIST_SCHEMA, strict: true } },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Owner's language: ${lang || "hi"}\n\n${text.slice(0, 8000)}` },
      ],
    }),
  });
  if (status !== 200) throw new Error(`sarvam chat ${status}: ${j.error?.message || "error"}`);
  const content = (j.choices?.[0]?.message?.content || "").replace(/^```(json)?|```$/g, "").trim();
  const start = content.indexOf("{");
  const parsed = JSON.parse(start >= 0 ? content.slice(start, content.lastIndexOf("}") + 1) : content);
  return (parsed.rows || [])
    .map((r) => ({ name: String(r.name || "").trim(), amount: Math.round(Number(r.amount)) }))
    .filter((r) => r.name && r.amount > 0 && r.amount < 1000000);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  if (!hasSarvam()) return send(res, 501, { error: "No SARVAM_API_KEY configured" });
  try {
    const { text, image, mime, lang } = await readJson(req);
    let source = text;
    if (image) source = await readPage(image, mime, lang);
    if (!source?.trim()) return send(res, 200, { rows: [], text: "" });
    let rows;
    try {
      rows = await extractRows(source, lang);
    } catch (e) {
      console.warn("khata list retry:", e.message);
      rows = await extractRows(source, lang); // occasional malformed JSON: one retry
    }
    return send(res, 200, { rows, text: source });
  } catch (e) {
    console.error("khata failed:", e.message);
    return send(res, 502, { error: e.message });
  }
}
