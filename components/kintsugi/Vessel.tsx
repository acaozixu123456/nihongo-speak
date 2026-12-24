"use client";

import { useId, useMemo } from "react";
import type { VesselKind } from "@/content/kintsugi-roots";

// One piece of pottery, drawn from its right-hand outline, broken where the learner's mistakes are.
// levels: one crack each, 0 open, 1 and 2 lacquered, 3 gold. from: the levels before this sitting, so
// what was mended today is seen being filled. focus: the crack being worked on, lit up.
type Props = { kind: VesselKind; glaze: number; levels: number[]; from?: number[]; size?: number; focus?: number; className?: string };

// Half outlines on a 240 x 240 sheet: [distance from the middle, height]. open: the rim seen from above.
const SHAPES: Record<VesselKind, { p: [number, number][]; open?: number; hit: [number, number] }> = {
  vase: { p: [[26, 34], [22, 48], [20, 64], [34, 84], [60, 110], [68, 142], [56, 178], [36, 204], [34, 212]], open: 26, hit: [-14, 126] },
  teabowl: { p: [[82, 74], [84, 96], [81, 124], [72, 154], [52, 180], [34, 188], [34, 200]], open: 82, hit: [20, 122] },
  plate: { p: [[104, 104], [98, 126], [78, 146], [50, 158], [40, 160], [40, 168]], open: 104, hit: [-18, 108] },
  teapot: { p: [[30, 74], [50, 82], [70, 104], [76, 134], [66, 166], [44, 186], [40, 194]], hit: [-10, 126] },
  bell: { p: [[22, 58], [44, 66], [58, 92], [64, 128], [72, 164], [78, 188], [76, 196]], hit: [12, 118] },
  bottle: { p: [[16, 30], [12, 42], [13, 74], [22, 98], [46, 124], [54, 156], [48, 188], [38, 206], [37, 212]], open: 16, hit: [8, 148] },
  jar: { p: [[42, 62], [40, 72], [58, 84], [78, 110], [80, 142], [66, 176], [46, 196], [44, 204]], open: 42, hit: [-22, 128] },
  urn: { p: [[34, 48], [30, 60], [44, 74], [70, 96], [74, 122], [58, 158], [38, 190], [40, 206]], open: 34, hit: [14, 112] },
  cup: { p: [[56, 70], [56, 100], [54, 140], [50, 176], [44, 194], [36, 200]], open: 56, hit: [-10, 124] },
  chest: { p: [[60, 70], [74, 78], [80, 104], [80, 152], [74, 182], [60, 192], [58, 198]], hit: [16, 126] },
  bowl: { p: [[92, 92], [88, 118], [74, 148], [50, 172], [32, 178], [34, 192]], open: 92, hit: [-24, 126] },
};

// light, body, shade, and the brushwork on it
const GLAZES: [string, string, string, string][] = [
  ["#fdfefe", "#e9eff3", "#b9c8d3", "#2f5688"], // white with indigo
  ["#4c4743", "#2f2b29", "#151312", "#6a5f55"], // black raku
  ["#dcebe2", "#a9cbbb", "#6f9c8a", "#8bb5a3"], // celadon
  ["#c9794a", "#a4532b", "#6b2f16", "#d99a6a"], // iron red clay
  ["#8fa9c4", "#54789f", "#2b4869", "#dfe9f2"], // ash blue
  ["#f7f2e6", "#e6dcc4", "#bba984", "#8a6b3e"], // cream
  ["#5a7fb0", "#2f568c", "#17325a", "#dbe6f3"], // deep indigo
  ["#d9d4e4", "#b3abc7", "#7f7599", "#f3f0f8"], // wisteria
  ["#f6e4dd", "#e3bdb0", "#b98474", "#c96f58"], // hagi pink
  ["#d3c078", "#ab9440", "#6d5b20", "#8b7530"], // yellow seto
  ["#ffffff", "#eef1f1", "#c4cdcf", "#6e9a98"], // plain white
];

// A smooth line through the points.
function curve(pts: [number, number][]): string {
  let d = "";
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Crack = { main: string; side: string; dots: [number, number, number][] };

// Cracks run out from where the piece was hit. Each new one takes the widest gap left (the golden angle),
// so old ones stay where they were when another mistake comes in.
function cracks(kind: VesselKind, n: number): Crack[] {
  const seed = 97 + Object.keys(SHAPES).indexOf(kind) * 131;
  const [hx, hy] = SHAPES[kind].hit;
  const first = rand(seed)() * 360;
  return Array.from({ length: n }, (_, k) => {
    const r = rand(seed * (k + 3) + k * 977);
    const a0 = ((first + k * 137.508) * Math.PI) / 180;
    let [x, y, a] = [120 + hx, hy, a0];
    const pts: [number, number][] = [[x, y]];
    const dots: Crack["dots"] = [];
    for (let i = 0; i < 9; i++) {
      a = a0 + (r() - 0.5) * 1.15;
      const step = 12 + r() * 13;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      pts.push([x, y]);
      if (r() > 0.45) dots.push([x, y, 1.7 + r() * 1.5]);
    }
    const from = 2 + Math.floor(r() * 2);
    const turn = (r() > 0.5 ? 1 : -1) * (0.75 + r() * 0.35);
    let [sx, sy] = pts[from];
    const side: [number, number][] = [[sx, sy]];
    for (let i = 0; i < 3; i++) {
      const b = a0 + turn + (r() - 0.5) * 0.7;
      sx += Math.cos(b) * (9 + r() * 9);
      sy += Math.sin(b) * (9 + r() * 9);
      side.push([sx, sy]);
    }
    const line = (q: [number, number][]) => q.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
    return { main: line(pts), side: line(side), dots };
  });
}

export default function Vessel({ kind, glaze, levels, from, size = 220, focus, className }: Props) {
  const uid = useId().replace(/[^\w]/g, "");
  const { p, open } = SHAPES[kind];
  const g = GLAZES[glaze % GLAZES.length];
  const body = useMemo(() => {
    const right = p.map(([x, y]): [number, number] => [120 + x, y]);
    const left = [...p].reverse().map(([x, y]): [number, number] => [120 - x, y]);
    return `M${right[0][0]} ${right[0][1]}${curve(right)} L${left[0][0]} ${left[0][1]}${curve(left)} Z`;
  }, [p]);
  const lines = useMemo(() => cracks(kind, levels.length), [kind, levels.length]);
  const top = p[0];
  const foot = p[p.length - 1];
  const wide = Math.max(...p.map(([x]) => x));
  const ry = open ? Math.max(4, open * 0.17) : 0;
  const whole = levels.length > 0 && levels.every((l) => l >= 3);

  return (
    <svg className={`kg-vessel${whole ? " whole" : ""} ${className ?? ""}`} viewBox="0 0 240 240" width={size} height={size} aria-hidden>
      <defs>
        <linearGradient id={`${uid}b`} x1="0" x2="1">
          <stop offset="0" stopColor={g[1]} />
          <stop offset=".3" stopColor={g[0]} />
          <stop offset=".62" stopColor={g[1]} />
          <stop offset="1" stopColor={g[2]} />
        </linearGradient>
        <linearGradient id={`${uid}s`} x1="0" x2="0" y1="0" y2="1">
          <stop offset=".45" stopColor={g[2]} stopOpacity="0" />
          <stop offset="1" stopColor={g[2]} stopOpacity=".6" />
        </linearGradient>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7e3a1" />
          <stop offset=".35" stopColor="#d9a93c" />
          <stop offset=".6" stopColor="#b17d1e" />
          <stop offset="1" stopColor="#eccb6b" />
        </linearGradient>
        <radialGradient id={`${uid}f`}>
          <stop offset="0" stopColor="#1f2a3a" stopOpacity=".28" />
          <stop offset="1" stopColor="#1f2a3a" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}c`}>
          <path d={body} />
        </clipPath>
      </defs>

      <ellipse cx="122" cy={foot[1] + 3} rx={foot[0] + 34} ry="9" fill={`url(#${uid}f)`} />
      {kind === "teapot" && (
        <>
          <path d="M190 116c26-10 24-34 34-44l-12-5c-10 12-12 30-30 32" fill={`url(#${uid}b)`} stroke={g[2]} strokeWidth="1" />
          <path d="M80 82C60 20 180 20 160 82" fill="none" stroke="#5b4630" strokeWidth="7" strokeLinecap="round" />
          <path d="M80 82C60 20 180 20 160 82" fill="none" stroke="#a98957" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      <path d={body} fill={`url(#${uid}b)`} />

      <g clipPath={`url(#${uid}c)`}>
        <Brush kind={kind} color={g[3]} wide={wide} />
        <path d={body} fill={`url(#${uid}s)`} />
        <path d={`M${120 - wide * 0.62} ${top[1] + 34}q-6 40 6 78`} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".38" />
        {lines.map((c, k) => (
          <Seam key={k} c={c} lit={focus === k} level={levels[k]} was={from?.[k] ?? levels[k]} gold={`url(#${uid}g)`} dark={glaze === 1 || glaze === 6} delay={0.5 + k * 0.12} />
        ))}
      </g>

      {open ? (
        <>
          <ellipse cx="120" cy={top[1]} rx={open} ry={ry} fill={g[2]} />
          <ellipse cx="120" cy={top[1] + ry * 0.24} rx={open - 3} ry={ry * 0.74} fill={g[1]} opacity=".55" />
          <ellipse cx="120" cy={top[1]} rx={open} ry={ry} fill="none" stroke={g[0]} strokeWidth="1.6" />
        </>
      ) : (
        <>
          <ellipse cx="120" cy={top[1]} rx={top[0]} ry="6" fill={g[0]} />
          <circle cx="120" cy={top[1] - 9} r="8" fill={`url(#${uid}b)`} stroke={g[2]} strokeWidth=".8" />
        </>
      )}
    </svg>
  );
}

// A little decoration under the glaze, different on each shape.
function Brush({ kind, color, wide }: { kind: VesselKind; color: string; wide: number }) {
  const s = { fill: "none", stroke: color, strokeLinecap: "round" as const };
  switch (kind) {
    case "vase":
      return <g {...s} strokeWidth="2.2" opacity=".75"><path d="M44 92q76 24 152 0M44 98q76 24 152 0" /><path d="M120 196c-2-30 6-48 22-62M126 168c-14-6-22-16-24-28M130 152c12-2 20-8 24-18" strokeWidth="3" /><circle cx="143" cy="132" r="5" fill={color} /><circle cx="101" cy="138" r="4" fill={color} /><circle cx="155" cy="132" r="4" fill={color} /></g>;
    case "teabowl":
      return <g opacity=".5"><path d="M20 70h200v22c-20 14-32-4-52 8s-34 14-52 2-40 10-60 0-30 8-36-2z" fill={color} /></g>;
    case "plate":
      return <g {...s} strokeWidth="2" opacity=".8"><path d="M20 118q100 34 200 0M30 134q90 34 180 0" /></g>;
    case "bell":
      return <g {...s} strokeWidth="1.8" opacity=".7">{[0, 1, 2].map((k) => <path key={k} d={`M36 ${142 + k * 14}q14-10 28 0t28 0 28 0 28 0 28 0 28 0`} />)}</g>;
    case "bottle":
      return <g opacity=".55"><path d="M60 96h120v18c-12 22-20 4-30 16s-14 26-24 8-18 4-28-10-26 4-38-10z" fill={color} /></g>;
    case "jar":
      return <g {...s} strokeWidth="2.4" opacity=".85"><path d="M34 100q86 26 172 0M34 160q86 26 172 0" />{[62, 92, 122, 152, 182].map((x) => <path key={x} d={`M${x} 126c-8 6-8 14 0 20c8-6 8-14 0-20z`} />)}</g>;
    case "urn":
      return <g fill={color} opacity=".55">{[70, 95, 120, 145, 170].map((x, i) => <circle key={x} cx={x} cy={100 + (i % 2) * 14} r="6" />)}</g>;
    case "cup":
      return <g {...s} strokeWidth="6" opacity=".5"><path d={`M${120 - wide} 104q56 18 ${wide * 2} 0`} /><path d={`M${120 - wide} 172q56 16 ${wide * 2} 0`} strokeWidth="2.5" /></g>;
    case "chest":
      return <g {...s} strokeWidth="1.8" opacity=".6">{[60, 84, 108, 132, 156, 180].map((x) => <path key={x} d={`M${x - 26} 60l60 150M${x + 26} 60l-60 150`} />)}</g>;
    case "bowl":
      return <g {...s} strokeWidth="2" opacity=".6"><path d="M26 112q94 30 188 0" /><path d="M36 124q84 28 168 0" strokeWidth="5" /></g>;
    default:
      return null;
  }
}

function Seam({ c, level, was, gold, dark, delay, lit }: { c: Crack; lit: boolean; level: number; was: number; gold: string; dark: boolean; delay: number }) {
  const up = level > was;
  const draw = up ? { className: "kg-draw", style: { animationDelay: `${delay}s` } } : {};
  const open = (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={c.main} stroke={dark ? "#cfc6ba" : "#fff"} strokeWidth="1.4" opacity=".7" transform="translate(1.1 1.1)" />
      <path d={c.main} stroke={dark ? "#050404" : "#3b2f29"} strokeWidth="1.7" />
      <path d={c.side} stroke={dark ? "#050404" : "#3b2f29"} strokeWidth="1.1" opacity=".85" />
    </g>
  );
  const lacquer = (l: number, d = {}) => (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={c.main} pathLength={1} stroke={l > 1 ? "#a8492f" : "#6d2a1e"} strokeWidth={l > 1 ? 3.4 : 2.8} {...d} />
      <path d={c.side} pathLength={1} stroke={l > 1 ? "#a8492f" : "#6d2a1e"} strokeWidth={l > 1 ? 2.2 : 1.8} {...d} />
      {l > 1 && <path d={c.main} stroke="#e3b878" strokeWidth="1" strokeDasharray="1 7" opacity=".9" />}
    </g>
  );
  const golden = (d = {}) => (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={c.main} pathLength={1} stroke="#8a5d12" strokeWidth="4.6" {...d} />
      <path d={c.side} pathLength={1} stroke="#8a5d12" strokeWidth="3.2" {...d} />
      <path d={c.main} pathLength={1} stroke={gold} strokeWidth="3.4" {...d} />
      <path d={c.side} pathLength={1} stroke={gold} strokeWidth="2.2" {...d} />
      {c.dots.map(([x, y, r], k) => (
        <circle key={k} cx={x} cy={y} r={r} fill={gold} stroke="#8a5d12" strokeWidth=".5" className={up ? "kg-pop" : undefined} style={up ? { animationDelay: `${delay + 0.5 + k * 0.12}s` } : undefined} />
      ))}
    </g>
  );
  const at = (l: number, d = {}) => (l >= 3 ? golden(d) : l >= 1 ? lacquer(l, d) : open);
  return (
    <g>
      {lit && !up && <path className="kg-lit" d={c.main} fill="none" stroke="#e8b84a" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" />}
      {up && at(was)}
      {at(level, draw)}
    </g>
  );
}

