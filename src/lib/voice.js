// One place for "hear" and "say".
// Hearing: Wispr Flow / Sarvam via /api/stt when the server has a key, else Chrome's Web Speech (hi-IN).
// Speaking: Sarvam Bulbul via /api/tts when available, else the browser's Hindi voice.
import { recordUtterance, stopRecording, getAudioCtx, unlockAudio } from "./recorder";
import { speechCode, t } from "./i18n.js";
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

// long: for reading a list aloud (old khata) — waits through longer pauses.
export async function listen({ maxMs = 9000, onLevel, onInterim, long = false } = {}) {
  await configReady;
  if (config.stt) return listenServer({ maxMs, onLevel, silenceMs: long ? 2600 : undefined });
  if (SR) return listenBrowser({ maxMs, onLevel, onInterim, long });
  return { text: "", durationMs: 0, error: "unsupported" };
}

async function listenServer({ maxMs, onLevel, silenceMs }) {
  let rec;
  try {
    rec = await recordUtterance({ maxMs, onLevel, ...(silenceMs ? { silenceMs } : {}) });
  } catch (e) {
    return { text: "", durationMs: 0, error: e.message };
  }
  if (!rec.wav) return { text: "", durationMs: 0 };
  try {
    const r = await fetch("/api/stt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audio: rec.wav, language: speechCode() }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "stt");
    return { text: (j.text || "").trim(), durationMs: rec.speechMs, provider: j.provider };
  } catch (e) {
    console.error(e);
    return { text: "", durationMs: rec.speechMs, error: "stt-failed" };
  }
}

async function listenBrowser({ maxMs, onLevel, onInterim, long }) {
  const stopLevel = await levelMeter(onLevel);
  try {
    return await new Promise((resolve) => {
      const rec = new SR();
      currentRec = rec;
      rec.lang = speechCode();
      rec.interimResults = true;
      rec.continuous = Boolean(long);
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
// The browser's own voice for the chosen language (used when there is no Sarvam key).
function pickVoice(code = speechCode()) {
  const voices = window.speechSynthesis?.getVoices() || [];
  const two = code.slice(0, 2);
  return (
    voices.find((v) => v.lang === code && /google/i.test(v.name)) ||
    voices.find((v) => v.lang === code) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(two)) ||
    null
  );
}
if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => pickVoice());
}
export const hasHindiVoice = () => Boolean(config.tts || pickVoice());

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
      const language = speechCode();
      let src = ttsCache.get(language + text);
      if (!src) {
        const r = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language }),
        });
        const j = await r.json();
        if (!r.ok || !j.audio) throw new Error(j.error || "tts");
        src = `data:audio/mp3;base64,${j.audio}`;
        ttsCache.set(language + text, src);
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
    u.lang = speechCode();
    const voice = pickVoice();
    if (voice) u.voice = voice;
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

// Messages for mic problems, shown and spoken in the chosen language.
const MIC_KEYS = {
  "not-allowed": "mic_not_allowed",
  "service-not-allowed": "mic_no_api",
  "no-mic": "mic_no_mic",
  "audio-capture": "mic_no_mic",
  "no-mic-api": "mic_no_api",
  unsupported: "mic_unsupported",
  network: "mic_network",
  "stt-failed": "mic_stt_failed",
  busy: "mic_busy",
};
export function micErrorMessage(code) {
  return t(MIC_KEYS[code] || "notClear");
}
