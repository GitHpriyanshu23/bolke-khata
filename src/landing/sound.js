// Sound for the landing-page shop. Voices are pre-made mp3s in public/sounds
// (scripts/make-voices.mjs), so playing them never calls an API. Street ambience
// and little effects are synthesised with Web Audio, so they need no files at all.
import { VISITS, LINES, clipName } from "./story.js";

export function createSound() {
  let on = false;
  let ctx = null;
  let master = null;
  let ambience = null;
  let birdTimer = null;
  const clips = new Map();
  let current = null;

  function preload() {
    if (clips.size) return;
    VISITS.forEach((v, i) =>
      LINES.forEach((f) => {
        if (!v[f]) return;
        const a = new Audio(clipName(i, f));
        a.preload = "auto";
        clips.set(`${i}-${f}`, a);
      }),
    );
  }

  // Returns how long the line takes in ms (0 when sound is off), so the scene can wait for it.
  function line(i, field) {
    if (!on) return 0;
    const a = clips.get(`${i}-${field}`);
    if (!a) return 0;
    try {
      current?.pause();
      a.currentTime = 0;
      a.volume = 1;
      a.play().catch(() => {});
      current = a;
    } catch {
      return 0;
    }
    return Number.isFinite(a.duration) ? Math.round(a.duration * 1000) : 0;
  }

  // ---------- synthesised sounds ----------
  function tone(freq, start, dur, { type = "sine", gain = 0.2, to } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (to) o.frequency.exponentialRampToValueAtTime(to, start + dur * 0.8);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(master);
    o.start(start);
    o.stop(start + dur + 0.05);
  }
  const FX = {
    // the app's "saved" chime
    ting: (t) => {
      tone(1320, t, 0.4, { gain: 0.18 });
      tone(1760, t + 0.09, 0.5, { gain: 0.12 });
    },
    // coins on the counter
    coins: (t) => {
      for (let k = 0; k < 4; k++) tone(3200 + Math.random() * 1800, t + k * 0.06 + Math.random() * 0.03, 0.18, { type: "triangle", gain: 0.06 });
    },
    // mic opening on the phone
    mic: (t) => tone(880, t, 0.12, { gain: 0.08, to: 1180 }),
    // bicycle bell from the street
    bell: (t) => {
      for (const d of [0, 0.16]) {
        tone(2350, t + d, 0.7, { gain: 0.05 });
        tone(5600, t + d, 0.35, { gain: 0.02 });
      }
    },
    chirp: (t) => {
      const n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) tone(2600 + Math.random() * 900, t + k * 0.13, 0.09, { gain: 0.025, to: 3900 + Math.random() * 600 });
    },
  };
  function fx(name) {
    if (!on || !ctx) return;
    FX[name]?.(ctx.currentTime + 0.01);
  }

  // quiet street hum: brown noise through a low-pass filter
  function startAmbience() {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1.5);
    src.connect(lp).connect(g).connect(master);
    src.start();
    ambience = { src, g };
    const loop = () => {
      birdTimer = setTimeout(() => {
        fx(Math.random() < 0.25 ? "bell" : "chirp");
        loop();
      }, 5000 + Math.random() * 9000);
    };
    loop();
  }
  function stopAmbience() {
    clearTimeout(birdTimer);
    if (ambience) {
      const { src, g } = ambience;
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
      setTimeout(() => src.stop(), 800);
      ambience = null;
    }
  }

  return {
    get on() {
      return on;
    },
    preload,
    line,
    fx,
    // Safe to call before any click: the audio stays silent until the browser allows it
    // (the first tap or key press anywhere on the page, see unlock()).
    enable() {
      preload();
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (!master) {
        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(ctx.destination);
      }
      ctx.resume().catch(() => {});
      on = true;
      if (!ambience) startAmbience();
      if (ctx.state === "running") fx("ting");
    },
    // Call from any user gesture: browsers only start audio after one.
    unlock() {
      if (on && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    },
    disable() {
      on = false;
      current?.pause();
      if (ctx) stopAmbience();
    },
  };
}
