// POST /api/stt  { audio: <base64 16 kHz mono WAV> }  →  { text, provider }
// Uses Wispr Flow if WISPR_API_KEY is set, otherwise Sarvam (saaras:v4) if SARVAM_API_KEY is set.
import { readJson, send } from "./_lib/http.js";
import { sarvamFetch, hasSarvam } from "./_lib/sarvam.js";

async function wispr(audio) {
  const r = await fetch("https://platform-api.wisprflow.ai/api/v1/dash/api", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WISPR_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      audio,
      language: ["hi"],
      context: {
        app: { name: "Bolke Khata", type: "other" },
        dictionary_context: ["udhaar", "jama", "baaki", "kirana", "Parle-G", "rupaye"],
      },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`wispr ${r.status}: ${j.detail || "error"}`);
  return j.text || "";
}

async function sarvam(audio) {
  const form = new FormData();
  form.append("file", new Blob([Buffer.from(audio, "base64")], { type: "audio/wav" }), "speech.wav");
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", "hi-IN");
  const { status, json: j } = await sarvamFetch("https://api.sarvam.ai/speech-to-text", { body: form });
  if (status !== 200) throw new Error(`sarvam ${status}: ${j.error?.message || "error"}`);
  return j.transcript || "";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  try {
    const { audio } = await readJson(req);
    if (!audio) return send(res, 400, { error: "audio required" });
    if (process.env.WISPR_API_KEY) {
      try {
        return send(res, 200, { text: await wispr(audio), provider: "wispr" });
      } catch (e) {
        if (!hasSarvam()) throw e;
        console.error(e.message, "— falling back to Sarvam");
      }
    }
    if (hasSarvam()) return send(res, 200, { text: await sarvam(audio), provider: "sarvam" });
    return send(res, 501, { error: "No WISPR_API_KEY or SARVAM_API_KEY configured" });
  } catch (e) {
    console.error("stt failed:", e.message);
    return send(res, 502, { error: e.message });
  }
}
