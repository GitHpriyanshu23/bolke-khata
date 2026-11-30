import { hasSarvam } from "./_lib/sarvam.js";
// Tells the browser which speech providers the server has keys for.
import { send } from "./_lib/http.js";

export default function handler(req, res) {
  const wispr = Boolean(process.env.WISPR_API_KEY);
  const sarvam = hasSarvam();
  const claude = Boolean(process.env.ANTHROPIC_API_KEY);
  send(res, 200, {
    stt: wispr ? "wispr" : sarvam ? "sarvam" : null,
    tts: sarvam ? "sarvam" : null,
    parse: claude ? "claude" : sarvam ? "sarvam" : null,
  });
}
