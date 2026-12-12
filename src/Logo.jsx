// Bolke Khata mark: a khata page shaped like a speech bubble, with a red margin line,
// whose ruled lines have turned into voice bars. "Speak, and it's written."
export function LogoMark({ size = 40, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="बोलके खाता">
      <defs>
        <linearGradient id="bk-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1f7a4d" />
          <stop offset="1" stopColor="#0b3d2e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#bk-bg)" />
      <path d="M19 12h29a7 7 0 0 1 7 7v19a7 7 0 0 1-7 7H27l-9 8v-8.3A7 7 0 0 1 12 38V19a7 7 0 0 1 7-7Z" fill="#fdf6ec" />
      <path d="M20.5 16v25" stroke="#f87171" strokeWidth="1.8" strokeLinecap="round" />
      <g stroke="#ea580c" strokeWidth="3.4" strokeLinecap="round">
        <path d="M27 26v5" />
        <path d="M32.5 21.5v14" />
        <path d="M38 18.5v20" />
        <path d="M43.5 23v11" />
        <path d="M49 26.5v4" />
      </g>
    </svg>
  );
}

export function Logo({ size = 40, sub = "Bolke Khata", light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={size} className="shrink-0 drop-shadow-[0_6px_10px_rgba(11,61,46,0.25)]" />
      <div className="leading-none">
        <div className={`text-xl font-extrabold tracking-tight whitespace-nowrap ${light ? "text-white" : "text-ink"}`}>बोलके खाता</div>
        {sub && (
          // letter-spacing only for English: it pulls Hindi letters apart
          <div className={`mt-1 font-semibold ${/[\u0900-\u097F]/.test(sub) ? "text-xs" : "text-[11px] uppercase tracking-[0.2em]"} ${light ? "text-white/60" : "text-stone-500"}`}>{sub}</div>
        )}
      </div>
    </div>
  );
}
