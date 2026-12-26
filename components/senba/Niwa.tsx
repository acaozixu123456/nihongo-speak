"use client";

import { useEffect, useRef, useState } from "react";
import { jstToday } from "@/lib/kintsugi-model";
import { VERB_LIST, type VerbsProgress } from "@/lib/verbs-model";
import { bloomsOf, shoresOf } from "@/lib/verbs-isles";
import { shapeOf } from "@/lib/client/verbs";
import type { Flight } from "@/lib/world/flight";
import { lightAt } from "@/lib/world/hours";
import type { Bloom } from "@/lib/world/niwa";
import { Form, FormName, Tiles } from "./bits";
import { FingerSign } from "./Finger";

// What this phone has seen: the day whose flowers have opened, and the buds that came up on `day`; and whether a flower was ever touched.
const SEEN = "nihongo-speak:senba-niwa";
type Seen = { day: string; buds: string[]; open: string; hand: boolean };
const seenSoFar = (): Seen => {
  const none = { day: "", buds: [], open: "", hand: false };
  try {
    return { ...none, ...JSON.parse(localStorage.getItem(SEEN) ?? "{}") };
  } catch {
    return none;
  }
};
const keep = (s: Partial<Seen>) => {
  try {
    localStorage.setItem(SEEN, JSON.stringify({ ...seenSoFar(), ...s }));
  } catch {}
};
export const touched = () => keep({ hand: true });
const hourThere = () => Number(new Date().toLocaleString("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Tokyo" }));
// Changes with the day, and with the light of the hour.
export const skyNow = () => `${jstToday()} ${lightAt(hourThere())}`;
const keyOf = (b: Bloom) => `${b.id}:${b.form}`;

// What home looks like now; nothing yet for whoever has not said anything. Looking once makes it seen.
export function ashore(p: VerbsProgress) {
  const day = jstToday(), all = bloomsOf(p, day);
  if (!all.length) return undefined;
  const seen = seenSoFar(), old = new Set(seen.day === day ? seen.buds : []), buds = all.filter((b) => b.age === 0), risen = buds.filter((b) => !old.has(keyOf(b)));
  const last = all.find((b) => b.age === 1)?.day, fresh = !!last && seen.open !== last, blooms = [...buds.filter((b) => old.has(keyOf(b))), ...risen, ...all.filter((b) => b.age > 0)];
  keep({ day, buds: buds.map(keyOf), open: last ?? seen.open });
  return { shores: shoresOf(p, day, all), blooms, hour: hourThere(), fresh, risen: risen.length };
}

// The word of a flower on a slip of paper over it. In the morning a slip asks first: 待つ and 〜て, and the flower opens with 待って.
export function Words({ flight, onShow }: { flight: Flight; onShow: (on: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<{ i: number; b: Bloom; ask: boolean; hand: boolean }[]>([]);
  const had = useRef(""), shown = useRef(false);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      const n = flight.niwa, is = n ? [...n.words.keys()] : [], key = is.map((i) => i + (n!.asking === i ? "?" : "")).join();
      if (key !== had.current) (had.current = key), setOn(is.map((i) => ({ i, b: n!.blooms[i], ask: n!.asking === i, hand: !seenSoFar().hand })));
      if (shown.current !== (!!n && !n.done)) onShow((shown.current = !shown.current));
      const title = n?.done ? document.querySelector(".fw-title")?.getBoundingClientRect() : undefined;
      for (const el of [...(box.current?.children ?? [])] as HTMLElement[]) {
        const w = n?.word(Number(el.dataset.i));
        el.style.opacity = w ? String(w.k) : "0";
        if (!w) continue;
        // The nearer the flower, the larger its slip.
        const s = Math.min(1.7, Math.max(0.86, w.big / 62)), a = (el.offsetWidth / 2) * s, h = el.offsetHeight * s;
        const x = Math.min(innerWidth - a - 8, Math.max(a + 8, w.x * innerWidth));
        // The title stays free: the slip of a flower close under it hangs a little lower.
        const top = title && Math.abs((title.left + title.right) / 2 - x) < title.width / 2 + a ? title.bottom : 60;
        el.style.transform = `translate(${x}px, ${Math.max(h + top, w.y * innerHeight - 4) + 10 * (1 - w.k)}px) translate(-50%, -100%) scale(${s})`;
      }
    };
    step();
    return () => (cancelAnimationFrame(raf), onShow(false));
  }, [flight, onShow]);
  return (
    <div ref={box} className="fw-tags fw-words" aria-live="off">
      {on.map(({ i, b, ask, hand }) => {
        const v = VERB_LIST.find((q) => q.id === b.id)!, s = shapeOf(v, b.form);
        return ask ? (
          <div key={`${i}?`} data-i={i} className="ask">
            <p className="kg-ja" lang="ja"><Tiles src={shapeOf(v, "dic").src} /></p>
            <b><FormName f={b.form} v={v} /></b>
            {hand && <div className="fw-finger on" aria-hidden><i /><span><FingerSign /></span></div>}
          </div>
        ) : (
          <div key={i} data-i={i} className={b.age ? "" : "bud"}><p className="kg-ja" lang="ja"><Form s={s} tone="ok" /></p></div>
        );
      })}
    </div>
  );
}
