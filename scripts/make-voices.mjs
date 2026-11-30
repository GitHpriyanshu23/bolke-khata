// One-time: turns every line of the landing-page story into an mp3 in public/sounds,
// using Sarvam TTS. The website then plays these static files, so visitors never hit the API.
// Run: node --env-file=.env scripts/make-voices.mjs   (skips files that already exist; --force redoes all)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { VISITS, LINES, KEEPER_VOICE, APP_VOICE, clipName } from "../src/landing/story.js";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("SARVAM_API_KEY missing (put it in .env)");
const force = process.argv.includes("--force");
mkdirSync("public/sounds", { recursive: true });

const speakerFor = (v, field) => (field === "reply" ? APP_VOICE : field === "say" || field === "confirm" ? KEEPER_VOICE : v.voice);
const spoken = (t) => t.replace(/₹\s?([\d,]+)/g, "$1 रुपये");

let made = 0;
for (const [i, v] of VISITS.entries()) {
  for (const field of LINES) {
    if (!v[field]) continue;
    const out = "public" + clipName(i, field);
    if (existsSync(out) && !force) continue;
    const r = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: spoken(v[field]),
        target_language_code: "hi-IN",
        model: "bulbul:v3",
        speaker: speakerFor(v, field),
        pace: field === "reply" ? 1.1 : 1.05,
        speech_sample_rate: 24000,
        output_audio_codec: "mp3",
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`${out}: ${JSON.stringify(j.error || j)}`);
    writeFileSync(out, Buffer.from(j.audios.join(""), "base64"));
    made++;
    console.log("✓", out, "-", speakerFor(v, field), "-", v[field]);
  }
}
console.log(made ? `made ${made} clips` : "all clips already exist");
