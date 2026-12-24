"use client";

import { rich, type Src, type Tile } from "@/lib/kintsugi-model";

// A sentence with readings over its kanji. tone colours the practised part: red for wrong, green for right.
export function Bits({ tile, tone }: { tile: Tile; tone?: "ok" | "bad" }) {
  return (
    <>
      {tile.bits.map((b, i) => {
        const inner = b.r ? (
          <ruby>
            {b.t}
            <rt>{b.r}</rt>
          </ruby>
        ) : (
          b.t
        );
        return b.on && tone ? (
          <span key={i} className={`kg-${tone}`}>{inner}</span>
        ) : (
          <span key={i}>{inner}</span>
        );
      })}
    </>
  );
}

export default function Ja({ src, tone, className = "", onClick }: { src: Src; tone?: "ok" | "bad"; className?: string; onClick?: () => void }) {
  const tiles = rich(src);
  const body = tiles.map((t, i) => (
    <span key={i} className="kg-t">
      <Bits tile={t} tone={tone} />
    </span>
  ));
  return onClick ? (
    <button type="button" className={`kg-ja ${className}`} onClick={onClick}>{body}</button>
  ) : (
    <p className={`kg-ja ${className}`}>{body}</p>
  );
}
