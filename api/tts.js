// POST /api/tts { text }  →  { audio: <base64 mp3> }   (Sarvam Bulbul, natural Hindi voice)
import { readJson, send } from "./_lib/http.js";
import { sarvamFetch, hasSarvam } from "./_lib/sarvam.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  if (!hasSarvam()) return send(res, 501, { error: "No SARVAM_API_KEY configured" });
  try {
    const { text, language } = await readJson(req);
    if (!text) return send(res, 400, { error: "text required" });
    const { status, json: j } = await sarvamFetch("https://api.sarvam.ai/text-to-speech", {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 2500),
        language_code: ["hi-IN", "en-IN", "mr-IN", "kn-IN"].includes(language) ? language : "hi-IN",
        model: "bulbul:v3",
        speaker: process.env.SARVAM_SPEAKER || "priya",
        pace: 1.1,
        speech_sample_rate: 24000,
        output_audio_codec: "mp3",
      }),
    });
    if (status !== 200) throw new Error(`sarvam tts ${status}: ${j.error?.message || "error"}`);
    return send(res, 200, { audio: (j.audios || []).join(""), format: "mp3" });
  } catch (e) {
    console.error("tts failed:", e.message);
    return send(res, 502, { error: e.message });
  }
}
