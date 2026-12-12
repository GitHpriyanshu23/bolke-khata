// Original folk-art pieces drawn in code, after Warli painting (white figures on
// terracotta, from the Sahyadri hills of Maharashtra), plus a toran and a kolam border.
// No images are used, so it stays sharp at any size.

const W = "#fbf3e4";

// One Warli figure standing at (x, y): two triangles for the body, a round head,
// stick limbs. `arms`: up | down | out | hold (hands joined with neighbours) | pot.
function Figure({ x, y, s = 1, arms = "down", flip = false, color = W }) {
  const a = {
    up: "M-5 -23 L-11 -31 M5 -23 L11 -31",
    down: "M-5 -23 L-9 -14 M5 -23 L9 -14",
    out: "M-5 -23 L-13 -21 M5 -23 L13 -21",
    hold: "M-5 -23 L-12 -18 M5 -23 L12 -18",
    pot: "M-5 -23 L-7 -32 M5 -23 L7 -32",
    phone: "M-5 -23 L-9 -14 M5 -23 L9 -29",
  }[arms];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill={color} stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="0" cy="-30.5" r="4" stroke="none" />
      <path d="M-6 -25 L6 -25 L0 -15 Z" />
      <path d="M0 -15 L-6.5 -6 L6.5 -6 Z" />
      <path d="M-3 -6 L-4.5 -3 L-6 0 M3 -6 L4.5 -3 L6 0" fill="none" />
      <path d={a} fill="none" />
      {arms === "pot" && <circle cx="0" cy="-39" r="4.5" fill="none" />}
      {arms === "phone" && <rect x="8" y="-35" width="3.6" height="6" rx="0.8" stroke="none" />}
    </g>
  );
}

function Tree({ x, y, s = 1 }) {
  const leaves = [];
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const r = 14 + ((i * 7) % 11);
    leaves.push(<circle key={i} cx={Math.cos(ang) * r} cy={-62 + Math.sin(ang) * r * 0.8} r="1.6" />);
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={W} fill={W} strokeWidth="1.6" strokeLinecap="round">
      <path d="M0 0 L0 -60 M0 -38 L-14 -52 M0 -44 L13 -58 M0 -54 L-8 -70 M0 -58 L7 -74" fill="none" />
      {leaves}
    </g>
  );
}

function Hut({ x, y, s = 1, door = true }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={W} fill="none" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-26 -28 L0 -50 L26 -28 Z" fill={W} fillOpacity="0.12" />
      <path d="M-22 -28 L-22 0 L22 0 L22 -28" />
      {door && <path d="M-5 0 L-5 -14 L5 -14 L5 0" />}
      {[-16, -10, 10, 16].map((dx) => (
        <circle key={dx} cx={dx} cy="-21" r="1" fill={W} stroke="none" />
      ))}
    </g>
  );
}

function Sun({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={W} strokeWidth="1.6" strokeLinecap="round">
      <circle r="10" fill="none" />
      <circle r="4" fill={W} stroke="none" />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <line key={i} x1={Math.cos(a) * 14} y1={Math.sin(a) * 14} x2={Math.cos(a) * 19} y2={Math.sin(a) * 19} />;
      })}
    </g>
  );
}

const bird = (x, y, k) => <path key={k} d={`M${x - 6} ${y} q3 -4 6 0 q3 -4 6 0`} fill="none" stroke={W} strokeWidth="1.3" strokeLinecap="round" />;

// The tarpa dance: a ring of dancers holding hands around the tarpa player.
function DanceRing({ cx, cy, rx, ry, n }) {
  const dancers = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    dancers.push({ x, y, s: 0.75 + (Math.sin(a) + 1) * 0.12, k: i });
  }
  dancers.sort((p, q) => p.y - q.y);
  return (
    <g>
      <ellipse cx={cx} cy={cy - 12} rx={rx} ry={ry} fill="none" stroke={W} strokeOpacity="0.25" strokeDasharray="1 5" />
      {dancers.map((d) => (
        <Figure key={d.k} x={d.x} y={d.y} s={d.s} arms="hold" />
      ))}
      <Figure x={cx} y={cy - 2} s={0.85} arms="out" />
      <path d={`M${cx + 8} ${cy - 22} q14 -2 20 -12`} fill="none" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

// A street market: the dance on the left, the kirana shop in the middle with the
// shopkeeper speaking into his phone (sound waves), a queue, huts and a tree.
export function WarliScene({ className = "" }) {
  return (
    <svg viewBox="0 0 1200 230" className={className} role="img" aria-label="Warli-style village market: a dance circle, a kirana shop, a queue of customers, huts and trees">
      <Sun x={1060} y={42} />
      {bird(560, 40, 1)}
      {bird(585, 30, 2)}
      {bird(610, 44, 3)}
      {bird(900, 58, 4)}
      {bird(922, 50, 5)}

      <DanceRing cx={175} cy={168} rx={135} ry={46} n={14} />

      {/* the shopkeeper, standing behind his counter */}
      <Figure x={520} y={204} s={1.2} arms="phone" />
      {/* the shop */}
      <g transform="translate(520 210)" stroke={W} fill="none" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M-80 -86 L0 -130 L80 -86 Z" fill={W} fillOpacity="0.12" />
        <path d="M-70 -86 L-70 0 M70 -86 L70 0" />
        <path d="M-80 -86 L80 -86" />
        {/* awning scallops */}
        <path d="M-76 -86 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0 q9.5 10 19 0" />
        {/* shelves with jars */}
        <path d="M-62 -58 L-26 -58 M-62 -40 L-26 -40 M26 -58 L62 -58 M26 -40 L62 -40" strokeOpacity="0.7" />
        {[-56, -40, 31, 47].map((dx, i) => (
          <rect key={dx} x={dx} y={i % 2 ? -70 : -69} width="9" height={i % 2 ? 12 : 11} rx="2" />
        ))}
        {[-50, -34, 36, 52].map((dx) => (
          <circle key={dx} cx={dx} cy="-46" r="4.5" />
        ))}
        {/* counter */}
        <path d="M-70 -24 L70 -24 L70 0 L-70 0 Z" fill="#8a3418" />
        <path d="M-70 -24 L70 -24 L70 0 L-70 0 Z" fill={W} fillOpacity="0.18" />
        {[-50, -25, 0, 25, 50].map((dx) => (
          <path key={dx} d={`M${dx - 6} -12 l6 -6 l6 6 l-6 6 z`} />
        ))}
      </g>
      {/* his words going into the phone */}
      <g stroke={W} fill="none" strokeWidth="1.5" strokeLinecap="round">
        <path d="M540 157 q5 5 0 10" />
        <path d="M545 153 q8 9 0 18" strokeOpacity="0.7" />
        <path d="M550 149 q11 13 0 26" strokeOpacity="0.4" />
      </g>

      {/* the queue */}
      <Figure x={640} y={210} s={1.1} arms="pot" flip />
      <Figure x={672} y={210} s={1.05} arms="down" flip />
      <Figure x={702} y={210} s={0.8} arms="up" flip />
      <Figure x={730} y={210} s={1.1} arms="pot" flip />

      <Hut x={820} y={210} s={1.1} />
      <Tree x={900} y={212} s={1.15} />
      <Hut x={985} y={210} s={0.95} />
      <Figure x={1040} y={210} s={1} arms="out" />
      <Figure x={1065} y={210} s={0.75} arms="up" />
      <Tree x={1130} y={212} s={0.9} />
      <Tree x={380} y={212} s={0.85} />
    </svg>
  );
}

// Tiles of tiny figures, used to fill the big wordmark.
export function WarliPatternDefs({ id }) {
  return (
    <defs>
      <pattern id={id} width="44" height="48" patternUnits="userSpaceOnUse">
        <rect width="44" height="48" fill={W} fillOpacity="0.92" />
        <g transform="translate(11 34) scale(0.62)">
          <Figure x={0} y={0} arms="up" color="#9a3b1b" />
        </g>
        <g transform="translate(33 22) scale(0.5)">
          <Figure x={0} y={0} arms="hold" color="#9a3b1b" />
        </g>
        <circle cx="33" cy="40" r="1.6" fill="#9a3b1b" />
        <circle cx="5" cy="8" r="1.2" fill="#9a3b1b" />
        <path d="M18 8 q3 -4 6 0 q3 -4 6 0" fill="none" stroke="#9a3b1b" strokeWidth="1.1" />
      </pattern>
    </defs>
  );
}

// A toran: mango leaves and marigold strings over a doorway.
export function Toran({ className = "", count = 34 }) {
  const step = 1200 / count;
  return (
    <svg viewBox="0 0 1200 62" preserveAspectRatio="xMidYMin slice" className={className} aria-hidden>
      <path d="M0 6 L1200 6" stroke="#5b3a1a" strokeWidth="2" />
      {Array.from({ length: count }, (_, i) => {
        const x = step / 2 + i * step;
        if (i % 3 === 1) {
          return (
            <g key={i}>
              {[14, 25, 36].map((y) => (
                <g key={y}>
                  <circle cx={x} cy={y} r="5.5" fill="#f59e0b" />
                  <circle cx={x} cy={y} r="2.4" fill="#ea580c" />
                </g>
              ))}
              <circle cx={x} cy="47" r="3.5" fill="#dc2626" />
            </g>
          );
        }
        return (
          <g key={i} transform={`translate(${x} 6) rotate(${i % 2 ? 6 : -6})`}>
            <path d="M0 0 C 9 10, 8 30, 0 42 C -8 30, -9 10, 0 0 Z" fill="#3f7d3a" />
            <path d="M0 3 L0 38" stroke="#2c5e28" strokeWidth="1" />
          </g>
        );
      })}
    </svg>
  );
}

// A kolam border: a chain of loops around a row of dots, as drawn at a doorstep.
export function Kolam({ className = "", color = W }) {
  return (
    <svg className={className} aria-hidden preserveAspectRatio="none" viewBox="0 0 1200 36">
      <defs>
        <pattern id="kolam-tile" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 18 Q18 -2 36 18 Q18 38 0 18 Z" fill="none" stroke={color} strokeWidth="1.4" />
          <circle cx="18" cy="18" r="2.2" fill={color} />
          <circle cx="0" cy="18" r="1.2" fill={color} />
          <circle cx="36" cy="18" r="1.2" fill={color} />
        </pattern>
      </defs>
      <rect width="1200" height="36" fill="url(#kolam-tile)" />
    </svg>
  );
}
