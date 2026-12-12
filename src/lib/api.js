import { localParse } from "./localParser";
import { getConfig } from "./voice";
import { getLang } from "./i18n.js";

// Ask the server-side LLM first; fall back to the on-device parser if it is slow, offline or unconfigured.
export async function parse(transcript, customers) {
  if (navigator.onLine && getConfig().parse) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          lang: getLang(),
          customers: customers.map(({ id, display_name, name_hi, aliases }) => ({
            id,
            display_name,
            aliases: [name_hi, ...(aliases || [])].filter(Boolean),
          })),
        }),
        signal: ctrl.signal,
      });
      if (res.ok) return { ...(await res.json()), source: "ai" };
    } catch {
      /* fall back */
    } finally {
      clearTimeout(t);
    }
  }
  return { ...localParse(transcript), source: "offline" };
}
