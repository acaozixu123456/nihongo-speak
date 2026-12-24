// The cat that watches the fireworks from the edge of the card, its back to us. Its tail keeps the beat of the
// song (--spb), its ears follow what happens.
export type Mood = "watch" | "joy" | "wow" | "sad" | "listen";
export default function Cat({ mood = "watch", spb = 0.55 }: { mood?: Mood; spb?: number }) {
  return (
    <svg className={`hn-cat ${mood}`} style={{ "--spb": `${spb * 2}s` } as React.CSSProperties} viewBox="0 0 96 92" aria-hidden>
      <path className="tail" d="M66 80c12 3 21-2 21-12 0-8-7-11-8-18" fill="none" stroke="#2a2638" strokeWidth="8" strokeLinecap="round" />
      <g className="body">
        <path d="M46 34c-15 0-26 17-26 37 0 13 9 18 26 18s26-5 26-18c0-20-11-37-26-37z" fill="#2a2638" />
        <path d="M26 58c1-11 8-21 18-23" fill="none" stroke="#7d86b8" strokeWidth="1.6" strokeLinecap="round" opacity=".75" />
        <g className="head">
          <path className="ear l" d="M27 24L25 4.5c0-1.700 1.900-2.300 3-1L41 15z" fill="#2a2638" />
          <path className="ear r" d="M65 24L67 4.500c0-1.700-1.900-2.300-3-1L51 15z" fill="#2a2638" />
          <ellipse cx="46" cy="28" rx="21.500" ry="18" fill="#2a2638" />
          <path d="M26 24c1-6 5-10 10-12" fill="none" stroke="#7d86b8" strokeWidth="1.600" strokeLinecap="round" opacity=".8" />
        </g>
        <path d="M31 43c9 5 21 5 30 0" fill="none" stroke="#d2452f" strokeWidth="4.500" strokeLinecap="round" />
      </g>
    </svg>
  );
}
