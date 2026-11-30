// Records one utterance from the mic, stops on silence, returns 16 kHz mono WAV as base64.
let ctx;
export const getAudioCtx = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());

// Must be called synchronously inside a tap/click handler: browsers only start audio from a user gesture.
export function unlockAudio() {
  try {
    const c = getAudioCtx();
    if (c.state === "suspended") c.resume();
  } catch {
    /* no Web Audio */
  }
}

let active = null;
export function stopRecording() {
  active?.();
}

export async function recordUtterance({ maxMs = 9000, silenceMs = 1300, noSpeechMs = 6000, onLevel } = {}) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("no-mic-api");

  // Stop must work at every stage, even while the permission prompt is open.
  let cancelled = false;
  let finish = () => {
    cancelled = true;
  };
  active = () => finish();

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (e) {
    active = null;
    throw new Error(e.name === "NotAllowedError" || e.name === "SecurityError" ? "not-allowed" : "no-mic");
  }
  if (cancelled) {
    stream.getTracks().forEach((t) => t.stop());
    active = null;
    return { wav: null, speechMs: 0 };
  }

  // Level metering (for silence detection + the bars). Never awaited: if the audio context
  // can't run, we still record and fall back to a fixed-length recording.
  const ac = getAudioCtx();
  if (ac.state === "suspended") ac.resume().catch(() => {});
  let an = null;
  try {
    an = ac.createAnalyser();
    an.fftSize = 1024;
    ac.createMediaStreamSource(stream).connect(an);
  } catch {
    an = null;
  }
  const buf = new Uint8Array(1024);

  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((resolve) => (rec.onstop = resolve));

  const started = Date.now();
  let speechStart = 0;
  let lastLoud = 0;
  let noiseFloor = 0.015;
  let metered = false; // true once we have seen real audio data

  let timer;
  let hardStop;
  finish = () => {
    clearInterval(timer);
    clearTimeout(hardStop);
    active = null;
    if (rec.state !== "inactive") rec.stop();
  };
  active = finish;

  const tick = () => {
    const now = Date.now();
    const elapsed = now - started;
    if (an && ac.state === "running") {
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) {
        if (v !== 128) metered = true;
        sum += ((v - 128) / 128) ** 2;
      }
      const rms = Math.sqrt(sum / buf.length);
      if (elapsed < 300) noiseFloor = Math.max(noiseFloor, rms * 1.3);
      if (rms > Math.max(0.025, noiseFloor * 1.8)) {
        lastLoud = now;
        speechStart ||= now;
      }
      onLevel?.(Math.min(1, rms * 6));
    } else {
      // can't meter: show a gentle pulse so the owner knows it is recording
      onLevel?.(0.25 + 0.15 * Math.sin(elapsed / 120));
    }
    if (elapsed > maxMs) return finish();
    if (metered) {
      if (!speechStart && elapsed > noSpeechMs) return finish();
      if (speechStart && now - lastLoud > silenceMs) return finish();
    } else if (elapsed > 7000) {
      return finish(); // no metering: fixed 7 s window (or tap to stop)
    }
  };

  rec.start(250);
  timer = setInterval(tick, 50);
  hardStop = setTimeout(finish, maxMs + 1000);
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  onLevel?.(0);

  if (!chunks.length) return { wav: null, speechMs: 0 };
  if (metered && !speechStart) return { wav: null, speechMs: 0 }; // only silence
  const speechMs = speechStart ? lastLoud - speechStart : Date.now() - started;
  const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
  const wav = await toWav16k(await blob.arrayBuffer());
  return { wav, speechMs };
}

async function toWav16k(arrayBuf) {
  const decoded = await getAudioCtx().decodeAudioData(arrayBuf);
  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const s = off.createBufferSource();
  s.buffer = decoded;
  s.connect(off.destination);
  s.start();
  const pcm = (await off.startRendering()).getChannelData(0);

  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, str) => [...str].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  w(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  const bytes = new Uint8Array(out.buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
