"use client";

import { useRef } from "react";
import { plain } from "@/lib/kintsugi-model";
import { sayText, type Chain } from "@/lib/client/verbs";
import { progress as soundAt } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import type { Kana } from "@/lib/world/kites";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// A word that grew, on kites, and the voice that says it.
// The word after so many steps, each kana with the piece it came with. next: with the word that comes in by itself before
// the next of them (書かなければ なる).
export const kanaOf = (c: Chain, k: number, next = false): Kana[] => {
  let w: Kana[] = [], part = 0;
  const put = (s: string) => ((w = [...w, ...[...s].map((ch) => ({ ch, part }))]), part++);
  put(plain(c.v.src));
  for (const l of c.links.slice(0, k)) {
    if (l.join) put(l.join);
    w = w.slice(0, [...plain(l.base)].length);
    put(l.hit + l.tail);
  }
  if (next && c.links[k]?.join) put(c.links[k].join!);
  return w;
};
export function useTell(chain: Chain, flight: Flight) {
  const sung = useRef(0);
  // The kites hop one after the other as their kana are said. steps: how many the word has that is said.
  async function tell(steps: number) {
    const me = ++sung.current, n = kanaOf(chain, steps).length;
    let raf = 0;
    const look = () => {
      const a = soundAt();
      if (sung.current !== me) return;
      flight.sing(a.at > 0 && a.of ? ((a.at - 0.12) / Math.max(0.3, a.of - 0.4)) * n - 0.5 : -9);
      raf = requestAnimationFrame(look);
    };
    look();
    await Promise.race([sayText(steps ? chain.links[steps - 1].src : chain.v.src), wait(3500)]);
    cancelAnimationFrame(raf);
    if (sung.current === me) flight.sing(-9);
  }
  const still = () => {
    sung.current++;
    flight.sing(-9);
  };
  return { tell, still };
}
