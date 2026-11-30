// One place for "hear" and "say".
// Hearing: Wispr Flow / Sarvam via /api/stt when the server has a key, else Chrome's Web Speech (hi-IN).
// Speaking: Sarvam Bulbul via /api/tts when available, else the browser's Hindi voice.
import { recordUtterance, stopRecording, getAudioCtx, unlockAudio } from "./recorder";
export { unlockAudio };

let config = { stt: null, tts: null, parse: null };
export const configReady = fetch("/api/config")
  .then((r) => (r.ok ? r.json() : config))
  .then((c) => (config = c))
  .catch(() => config);
export const getConfig = () => config;

const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canHear = () => Boolean(config.stt || SR);

// ---------- hearing ----------
let currentRec = null;
export function stopListening() {
  stopRecording();
  try {
    currentRec?.stop();
  } catch {
    /* already stopped */
  }
}

export async function listen({ maxMs = 9000, onLevel, onInterim } = {}) {
  await configReady;
  if (config.stt) return listenServer({ maxMs, onLevel });
  if (SR) return listenBrowser({ maxMs, onLevel, onInterim });
  return { text: "", durationMs: 0, error: "unsupported" };
}

async function listenServer({ maxMs, onLevel }) {
  let rec;
  try {
    rec = await recordUtterance({ maxMs, onLevel });
  } catch (e) {
    return { text: "", durationMs: 0, error: e.message };
  }
  if (!rec.wav) return { text: "", durationMs: 0 };
  try {
    const r = await fetch("/api/stt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audio: rec.wav }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "stt");
    return { text: (j.text || "").trim(), durationMs: rec.speechMs, provider: j.provider };
  } catch (e) {
    console.error(e);
    return { text: "", durationMs: rec.speechMs, error: "stt-failed" };
  }
}

async function listenBrowser({ maxMs, onLevel, onInterim }) {
  const stopLevel = await levelMeter(onLevel);
  try {
    return await new Promise((resolve) => {
      const rec = new SR();
      currentRec = rec;
      rec.lang = "hi-IN";
      rec.interimResults = true;
      rec.continuous = false;
      let finalText = "";
      let interim = "";
      let start = 0;
      let end = 0;
      let error;
      const timer = setTimeout(() => rec.stop(), maxMs);
      rec.onspeechstart = () => (start = Date.now());
      rec.onspeechend = () => (end = Date.now());
      rec.onresult = (e) => {
        interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
          else interim += e.results[i][0].transcript;
        }
        onInterim?.(finalText + interim);
      };
      rec.onerror = (e) => {
        if (e.error !== "no-speech" && e.error !== "aborted") error = e.error;
      };
      rec.onend = () => {
        clearTimeout(timer);
        currentRec = null;
        resolve({ text: (finalText || interim).trim(), durationMs: start ? (end || Date.now()) - start : 0, error, provider: "browser" });
      };
      try {
        rec.start();
      } catch {
        resolve({ text: "", durationMs: 0, error: "busy" });
      }
    });
  } finally {
    stopLevel();
  }
}

async function levelMeter(onLevel) {
  if (!onLevel || !navigator.mediaDevices?.getUserMedia) return () => {};
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ac = audio();
    const an = ac.createAnalyser();
    ac.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(512);
    let raf;
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (const v of buf) s += ((v - 128) / 128) ** 2;
      onLevel(Math.min(1, Math.sqrt(s / buf.length) * 5));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      onLevel(0);
    };
  } catch {
    return () => {};
  }
}

// ---------- speaking ----------
const ttsCache = new Map();
let player = null;
let hindiVoice = null;

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  hindiVoice =
    voices.find((v) => v.lang === "hi-IN" && /google/i.test(v.name)) ||
    voices.find((v) => v.lang === "hi-IN") ||
    voices.find((v) => v.lang?.toLowerCase().startsWith("hi")) ||
    null;
}
if (typeof window !== "undefined" && window.speechSynthesis) {
  pickVoice();
  window.speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}
export const hasHindiVoice = () => Boolean(config.tts || hindiVoice);

export function stopSpeaking() {
  player?.pause();
  window.speechSynthesis?.cancel();
}

export async function speak(text, { muted } = {}) {
  if (muted || !text) return;
  stopSpeaking();
  await configReady;
  if (config.tts) {
    try {
      let src = ttsCache.get(text);
      if (!src) {
        const r = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const j = await r.json();
        if (!r.ok || !j.audio) throw new Error(j.error || "tts");
        src = `data:audio/mp3;base64,${j.audio}`;
        ttsCache.set(text, src);
      }
      await playUrl(src);
      return;
    } catch (e) {
      console.warn("Sarvam TTS failed, using browser voice", e);
    }
  }
  await speakBrowser(text);
}

function playUrl(src) {
  return new Promise((resolve, reject) => {
    player = new Audio(src);
    player.onended = resolve;
    player.onerror = reject;
    player.play().catch(reject);
  });
}

function speakBrowser(text) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "hi-IN";
    if (hindiVoice) u.voice = hindiVoice;
    u.rate = 1.05;
    u.onend = resolve;
    u.onerror = resolve;
    window.speechSynthesis.speak(u);
    setTimeout(resolve, Math.max(2500, text.length * 90));
  });
}

// ---------- sound ----------
const audio = getAudioCtx;
export function ting() {
  try {
    const c = audio();
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = 1320;
    g.gain.setValueAtTime(0.25, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.35);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.35);
  } catch {
    /* no audio */
  }
}

// Hindi messages for mic problems, shown and spoken.
export function micErrorMessage(code) {
  return (
    {
      "not-allowed": "माइक की अनुमति नहीं मिली। ऊपर एड्रेस बार में 🔒 दबाकर माइक Allow कीजिए।",
      "no-mic": "माइक नहीं मिला। माइक जोड़कर फिर कोशिश कीजिए।",
      "no-mic-api": "इस ब्राउज़र में माइक नहीं चलता। Chrome में खोलिए।",
      unsupported: "इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलिए, या Sarvam key डालिए।",
      network: "आवाज़ पहचानने के लिए इंटरनेट चाहिए।",
      "service-not-allowed": "इस ब्राउज़र में आवाज़ पहचान बंद है। Chrome में खोलिए।",
      "audio-capture": "माइक नहीं मिला।",
      "stt-failed": "सर्वर से आवाज़ नहीं पहचानी गई। फिर बोलिए या टाइप कीजिए।",
      busy: "एक सेकंड रुककर फिर दबाइए।",
    }[code] || "आवाज़ साफ़ नहीं आई, फिर से बोलिए।"
  );
}
