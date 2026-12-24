"use client";

import type { TuneNote } from "@/lib/client/verbs-tunes";

export type Head = "" | "gold" | "ok" | "miss";

const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // semitone in the octave to its line or space
const place = (m: number) => (Math.floor(m / 12) - 5) * 7 + STEP[m % 12]; // C4 = 0

// The sitting as a line of music: one notehead for each card, gold when it came at once, hollow where it is
// still missing. `at`: where it is now.
export default function Staff({ parts, heads, at, big }: { parts: TuneNote[][]; heads: Head[]; at: number; big?: boolean }) {
  const n = parts.length;
  const W = 300;
  const x = (i: number) => 9 + (i * (W - 18)) / Math.max(1, n - 1);
  // Moved so the tune sits in the middle of the lines.
  const ps = parts.map((p) => place(p[0][0]));
  const mid = Math.round((Math.max(...ps) + Math.min(...ps)) / 2);
  const y = (p: TuneNote[]) => 16.6 - (place(p[0][0]) - mid) * 2.1;
  const r = Math.min(4.6, 135 / n);
  return (
    <svg className={`vb-staff${big ? " big" : ""}`} viewBox={`0 -4 ${W} 42`} role="progressbar" aria-label="进度" aria-valuenow={at} aria-valuemax={n}>
      {[8.2, 12.4, 16.6, 20.8, 25].map((l) => <line key={l} x1="0" x2={W} y1={l} y2={l} stroke="#cbc4b6" strokeWidth=".7" />)}
      {parts.map((p, i) => {
        const h = heads[i];
        const up = y(p) > 16;
        return (
          <g key={i} className={`vb-head ${h || "none"}${i === at ? " now" : ""}`}>
            {h && <line x1={x(i) + (up ? r * 0.92 : -r * 0.92)} x2={x(i) + (up ? r * 0.92 : -r * 0.92)} y1={y(p)} y2={y(p) + (up ? -13 : 13)} strokeWidth="1.1" />}
            <ellipse cx={x(i)} cy={y(p)} rx={r} ry={r * 0.76} transform={`rotate(-20 ${x(i)} ${y(p)})`} />
          </g>
        );
      })}
    </svg>
  );
}
