# बोलके खाता — Bolke Khata

A voice-first udhaar (credit) ledger for kirana shop owners. The owner speaks in Hindi or Hinglish ("Sharma ji ke bete ko do kilo cheeni, pachanve rupaye udhaar"), the app reads it back, and it saves on a spoken "haan". Typing is only a fallback.

## Run with Docker (one command)

```bash
docker compose up --build
```

Open http://localhost:3000. **No API keys or `.env` file are needed**: without keys the app uses Chrome's speech recognition and its on-device Hindi/Hinglish parser, and Settings ⚙️ shows that no server key is set. To turn on Sarvam / Wispr Flow, copy `.env.example` to `.env`, fill in a key, and run the command again.

The container builds the site and serves it with a small Node server (`server.js`), which also runs the same `api/` functions that Vercel runs.

## Run locally (development)

```bash
npm install
cp .env.example .env   # add SARVAM_API_KEY (recommended) — all keys optional
npm run dev
```

Open http://localhost:5173 in **Chrome** (not inside an embedded preview, which blocks the mic) and allow the microphone.

## Speech providers (pick by which keys are in `.env`)

Backup keys: set `SARVAM_API_KEY_2` (and `_3`) and the server switches to the next key automatically when one runs out of credit, is rate-limited or is rejected.

| Job | With `WISPR_API_KEY` | With `SARVAM_API_KEY` | With no keys |
|---|---|---|---|
| Listening (speech → text) | Wispr Flow API | Sarvam `saaras:v4`, hi-IN | Chrome Web Speech, hi-IN |
| Speaking (text → speech) | — | Sarvam `bulbul:v3` Hindi voice | Browser voice (Hindi if the OS has one) |
| Understanding | — | Sarvam `sarvam-105b` (JSON) | On-device Hindi/Hinglish parser |

With a server key the app records audio itself (MediaRecorder → 16 kHz WAV), so listening works in any modern browser, not just Chrome. Keys stay on the server (`api/stt.js`, `api/tts.js`, `api/parse.js`); the browser never sees them. **Settings ⚙️** shows which provider is active.

## Deploy (Vercel)

```bash
npx vercel
npx vercel env add SARVAM_API_KEY
npx vercel --prod
npx vercel env add SARVAM_API_KEY_2   # optional backup key
```

Use the HTTPS link on a phone; mic access needs HTTPS.

## Voice commands

- **Udhaar:** "Ramesh ko pachaas rupaye udhaar"
- **Payment:** "Ramesh ne do sau diye" / "Ramesh ka do sau jama karo"
- **Balance:** "Ramesh ka kitna baaki hai?"
- **Today:** "Aaj kitna udhaar gaya?"
- **Correct:** "Pachanve nahi, pachaas"
- **Undo:** "Galat hai" / "Pichla hatao"
- **Reminders:** "Sabko reminder bhejo"

## Safety checks for misheard input

- If the owner says nothing for 4 s, a safe entry auto-saves, with a 10 s Undo.
- These entries are **never auto-saved**: amount over ₹2,000, 10× the customer's usual amount, or confidence under 0.8. The app reads the amount back digit by digit.
- For numbers that sound alike (pachaas / pachpan / pachaasi), it shows a button for each.
- For very short or unclear audio it says "Awaaz saaf nahi aayi, phir se boliye".
- Every entry keeps the original transcript as proof. Every spoken reply is also shown as text.

## Next steps (not in the hackathon build)

Saved audio clips as proof, offline queueing, WhatsApp Business API voice notes, and a multi-device backend.
