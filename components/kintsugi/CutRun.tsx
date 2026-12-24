"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { answerOf, kanaOf } from "@/lib/kintsugi-model";
import type { Flash } from "@/lib/client/kintsugi";
import { buzz, verdict } from "@/lib/client/fx";
import { unlock } from "@/lib/client/player";
import type { Mending } from "@/lib/world/mending";
import { Mark, hear } from "./Cards";
import { Blade, Halves, type Cut, type P2 } from "./Cord";
import Ja from "./Ja";
import { Cross, Ring } from "./Signs";

// 连斩: the vessel throws sentences at us. The wrong ones are cut in the air, the right ones let through.
// About how long one is in the air: the way here, and the time it takes to read it; shorter as the run gets longer.
const lifeOf = (f: Flash, run: number) => (0.55 + 1.35 + [...kanaOf(f.src)].length * 0.14) * Math.max(0.6, 1 - run * 0.025);
type Gone = { key: number; f: Flash; cut?: Cut; wh?: P2; past?: boolean };

export default function CutRun({ flight, deck, running = true, onAnswer, onPause, onEnd }: { flight: Mending; deck: Flash[]; running?: boolean; onAnswer?: (right: boolean, f: Flash) => void; onPause?: (on: boolean) => void; onEnd: () => void }) {
  const [k, setK] = useState(-1);
  const [slip, setSlip] = useState<Flash | null>(null);
  const [gone, setGone] = useState<Gone[]>([]);
  const [from, setFrom] = useState<P2>([0, -200]);
  const paper = useRef<HTMLDivElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const good = useRef(0);
  const took = useRef(-1); // the one answered last
  const cb = useRef({ onAnswer, onPause, onEnd });
  cb.current = { onAnswer, onPause, onEnd };
  const f = deck[k], life = f ? lifeOf(f, run.current) : 1;

  useEffect(() => {
    flight.cutting(true);
    const t = setTimeout(() => setK(0), 1100);
    return () => {
      clearTimeout(t);
      flight.cutting(false);
    };
  }, [flight]);
  // Out of its mouth, and by us if nothing is done about it.
  useLayoutEffect(() => {
    if (k < 0 || slip) return;
    if (!deck[k]) return cb.current.onEnd();
    const r = place.current!.getBoundingClientRect(), j = flight.jarAt;
    setFrom([j.x - (r.left + r.width / 2), j.y - (r.top + r.height / 2)]);
    flight.spit();
  }, [k, slip, deck, flight]);
  useEffect(() => {
    if (!f || slip || !running) return;
    const t = setTimeout(() => answer(true, undefined, true), life * 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, slip, running]);

  // pass: let through as right; else it was cut.
  function answer(pass: boolean, cut?: Cut, late = false) {
    if (!f || slip || took.current === k) return;
    took.current = k;
    const right = pass === f.ok;
    verdict(right ? "right" : "wrong", true);
    cb.current.onAnswer?.(right, f);
    if (right) {
      run.current++;
      good.current++;
      flight.cut(good.current, true);
      buzz();
      const el = paper.current!;
      setGone((g) => [...g.slice(-3), { key: k, f, cut: pass ? undefined : (cut ?? { p: [0, el.offsetHeight * 0.75], q: [el.offsetWidth, el.offsetHeight * 0.25] }), wh: [el.offsetWidth, el.offsetHeight], past: !late }]);
      setK(k + 1);
    } else {
      run.current = 0;
      flight.cut(0, false);
      if (!pass) flight.fx("clang", 0.9);
      buzz(2);
      setSlip(f);
      cb.current.onPause?.(true);
      setTimeout(() => void hear(f.right), 500);
    }
  }
  function slash(_: number, c: Cut, at: P2) {
    unlock();
    void flight.sound();
    flight.fx("slash", 0.9);
    if (f && !f.ok) flight.scatter(...at, undefined, 26);
    answer(false, c);
  }
  const sheet = (x: Flash) => (
    <>
      <Ja src={answerOf(x.src)} className="mid" />
      <span className="kt-zh" lang="zh-Hans">{x.zh}</span>
    </>
  );
  return (
    <>
      <div ref={place} className="kt-air">
        {gone.map((g) => (
          <div key={g.key} className={`kt-sheet3 ${g.cut ? "cutup" : g.past ? "past" : "by"}`} aria-hidden>
            {g.cut && g.wh ? <Halves cut={g.cut} w={g.wh[0]} h={g.wh[1]}><span className="kt-sheet3 in">{sheet(g.f)}</span></Halves> : null}
            <span style={{ visibility: g.cut ? "hidden" : undefined, display: "contents" }}>{sheet(g.f)}</span>
          </div>
        ))}
        {f && !slip && (
          <div key={`p${k}`} ref={paper} data-strip={0} className="kt-sheet3 fly" style={{ "--x": `${from[0]}px`, "--y": `${from[1]}px`, "--life": `${life}s`, animationPlayState: running ? undefined : "paused" } as React.CSSProperties}>
            {sheet(f)}
          </div>
        )}
        {k < 0 && <b className="kt-shout" lang="ja">連斬</b>}
      </div>
      {f && !slip && <Blade on onCut={slash} onFling={() => answer(true)} />}
      {slip ? (
        <div className="kt-low">
          <div className="kt-card ask">
            {!slip.ok && <Ja src={answerOf(slip.src)} tone="bad" className="was" />}
            <div className="kt-model"><Mark ok /><Ja src={answerOf(slip.right)} tone="ok" className="mid" onClick={() => hear(slip.right)} /></div>
            <p className="kt-zh" lang="zh-Hans">{slip.zh}</p>
          </div>
          <button className="kt-go" onClick={() => { flight.clear(); flight.mood("angry", 0.8); setSlip(null); cb.current.onPause?.(false); setK(k + 1); }}>继续</button>
        </div>
      ) : (
        <div className="kt-low bare">
          <div className="kt-ox">
            <button className="x" aria-label="斩" onClick={() => slashBy()}><Cross /></button>
            <button className="o" aria-label="放行" onClick={() => answer(true)}><Ring /></button>
          </div>
        </div>
      )}
    </>
  );
  function slashBy() {
    const el = paper.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    slash(0, { p: [-10, r.height * 0.8], q: [r.width + 10, r.height * 0.2] }, [r.left + r.width / 2, r.top + r.height / 2]);
  }
}
