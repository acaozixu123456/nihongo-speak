"use client";

import { useEffect, useRef, useState } from "react";
import { hung, isOther, play as playKey, rightKey, shape, tagOf, whyWrong, type Key, type Pane, type Shape } from "@/lib/verbs-model";
import { countQuick, sayText, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import { Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import Finger from "./Finger";
import { Tiles, Why, Word, labelsOf } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// 登天: one verb changed three times, each time a level higher: on the river, on a mountain that comes up out of it, on the
// clouds. The three stand side by side on the card, as steps, and what has been made of one stays there. All three without
// a miss, and the whale leaps; they are said once more, one after the other, and down it goes, head first, to the river.
const TITLE = 2000;
type Phase = "title" | "ask" | "slip" | "right" | "over";
export default function Climb({ deck, shop, flight, hand, onDone }: { deck: Quick[]; shop: Shop; flight: Flight; hand: Hand; onDone: (score: number) => void }) {
  const [k, setK] = useState(0);
  const [phase, setPhase] = useState<Phase>("title");
  const [made, setMade] = useState<Shape | null>(null); // what was put in, right or wrong
  const [key, setKey] = useState<Key | null>(null); // the wrong window
  const [good, setGood] = useState<boolean[]>([]);
  const [fly, setFly] = useState<{ n: number; kana: string; tone: "ok" | "bad"; from: [number, number]; to: [number, number] } | null>(null);
  const now = useRef<Phase>("title");
  const [said, setSaid] = useState(-1); // which of the three is being said, at the end
  const from = useRef(0); // since when it can be answered
  const heard = useRef<Promise<void>>(Promise.resolve());
  const missed = useRef(false);
  const box = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const x = deck[k], v = x.v, right = rightKey(v, x.form);
  const to = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  const pose = (i: number) => flight.ask(labelsOf(v), { keys: hung(v, deck[i].form), id: `climb${i}`, level: i as 0 | 1 | 2 });

  useEffect(() => {
    flight.climb();
    const t = timers.current;
    // Its towers come up while the name of it is read.
    later(350, () => pose(0));
    later(TITLE, () => to("ask"));
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current!;
    if (phase === "ask" || phase === "slip") flight.sheet = el.offsetTop + el.offsetHeight;
  });
  // The time runs from when the windows can be read.
  useEffect(() => {
    if (phase !== "ask") return;
    let raf = 0;
    from.current = performance.now();
    const look = () => (flight.legible ? void (from.current = performance.now()) : void (raf = requestAnimationFrame(look)));
    look();
    return () => cancelAnimationFrame(raf);
  }, [phase, k, flight]);
  // What was right stays there until the next windows can be read: nothing is asked that can't be answered yet.
  useEffect(() => {
    if (phase !== "right" || k === deck.length - 1) return;
    let raf = 0;
    const t0 = performance.now(), look = () => {
      const t = performance.now() - t0;
      if (!(flight.posed === `climb${k + 1}` && flight.legible && t > 700) && t < 6000) return void (raf = requestAnimationFrame(look));
      missed.current = false;
      setKey(null);
      setMade(null);
      setK(k + 1);
      to("ask");
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, [phase, k, deck, flight]);
  // All three once more, one after the other.
  useEffect(() => {
    if (phase !== "over") return;
    let gone = false;
    void (async () => {
      await Promise.race([heard.current, wait(1500)]);
      for (let i = 0; i < deck.length; i++) {
        await wait(220);
        if (gone) return;
        setSaid(i);
        await Promise.race([sayText(shape(deck[i].v, deck[i].tail).src), wait(2200)]);
      }
      if (!gone) setSaid(-1);
    })();
    return () => void (gone = true);
  }, [phase, deck]);
  // Down again: then the page goes on.
  useEffect(() => {
    if (phase !== "over") return;
    const t0 = performance.now(), t = setInterval(() => {
      if (flight.climbing && performance.now() - t0 < 14000) return;
      clearInterval(t);
      cb.current(good.filter(Boolean).length);
    }, 120);
    return () => clearInterval(t);
  }, [phase, flight, good]);

  function send(at: Pane, s: Shape, tone: "ok" | "bad") {
    const r = box.current?.getBoundingClientRect(), d = flight.spot(at);
    if (r && s.hit) setFly((f) => ({ n: (f?.n ?? 0) + 1, kana: s.hit, tone, from: [d.x, d.y], to: [r.x + r.width / 2, r.y + r.height / 2] }));
  }
  function slip(at: Key | null) {
    missed.current = true;
    to("slip");
    setKey(at);
    setMade(at ? playKey(v, x.tail, at) : null);
    if (at && flight.hanging) flight.wrong(at, [right]);
    else {
      flight.wrong(null, [right]);
      if (at) flight.again(at);
    }
    verdict("wrong", true);
    buzz(2);
    shop.update((p) => countQuick(p, x, null));
  }
  function press(at: Pane | null) {
    if (!at || isOther(at) || (now.current !== "ask" && now.current !== "slip")) return;
    void flight.sound();
    const s = playKey(v, x.tail, right), hit = at === right || playKey(v, x.tail, at).kana === s.kana;
    if (!hit) {
      if (now.current === "slip") return flight.again(at);
      send(at, playKey(v, x.tail, at), "bad");
      return slip(at);
    }
    send(at, s, "ok");
    const fixed = missed.current, took = performance.now() - from.current, last = k === deck.length - 1;
    const t = flight.right(at, { grade: fixed ? "ok" : took < 1500 ? "fast" : took < 3200 ? "fine" : "ok", fixed, secs: 2 }) * 1000;
    buzz();
    if (!fixed) {
      verdict("right", true);
      shop.update((p) => countQuick(p, x, Math.max(200, took)));
    }
    to("right");
    setMade(s);
    setGood((g) => [...g, !fixed]);
    heard.current = sayText(s.src);
    if (last) return void later(t + 700, () => to("over"));
    // Out in the open the next stand ahead already.
    later(t + 260, () => pose(k + 1));
  }
  useEffect(() => {
    hand.current = press;
    return () => {
      hand.current = null;
    };
  });

  const long = deck.map((d) => shape(d.v, d.tail).ja.length); // they fit, however long the verb is
  const clean = good.length === deck.length && good.every(Boolean), done = phase === "right" || phase === "over";
  return (
    <>
      <div ref={sheet} className={`fw-card volley climb ${phase === "over" ? (clean ? "sky" : "sky brief") : phase}`}>
        {(phase === "title" || phase === "over") && <h2 key={phase} className="fw-shout">{clean ? "一气登天" : "登天"}</h2>}
        {phase === "title" ? (
          <p className="kg-ja fw-quick" lang="ja"><Tiles src={v.src} /><small className="fw-zh" lang="zh-Hans">{v.zh}</small></p>
        ) : phase === "over" ? null : (
          <>
            <p className="kg-ja fw-quick" key={k} lang="ja">
              <Word v={v} tail={x.tail} s={done ? made ?? undefined : phase === "slip" ? made ?? shape(v, x.tail) : undefined} look={done ? "good" : phase === "slip" ? (made ? "bad" : "wait") : "ask"} late={!!fly && (done || (phase === "slip" && !!made))} box={box} />
              {!done && tagOf(x.form) && <span className="fw-chip tail" lang="zh-Hans">{tagOf(x.form)}</span>}
            </p>
            <p className={phase === "slip" ? "fw-why" : "fw-zh"} lang="zh-Hans">{phase === "slip" ? <Why text={whyWrong(v, x.tail, key)} /> : v.zh}</p>
          </>
        )}
        <ol className="fw-steps" style={{ "--one": `${Math.min(20, 88 / Math.max(...long))}px`, "--all": `${Math.min(27, 320 / long.reduce((a, b) => a + b))}px` } as React.CSSProperties} aria-label={`${good.length} / ${deck.length}`}>
          {deck.map((d, i) => (
            <li key={d.form} className={`${i < good.length ? "done" : i === k && phase !== "title" ? "now" : ""}${said === i ? " said" : ""}`}>
              {i < good.length ? <><b className="kg-ja" lang="ja">{shape(d.v, d.tail).ja}</b><Tick /></> : <>{STEPS[i]}{tagOf(d.form) ? <span lang="zh-Hans">{tagOf(d.form)}</span> : <span lang="ja">〜{d.tail}</span>}</>}
            </li>
          ))}
        </ol>
      </div>
      {fly && (
        <span key={fly.n} className={`fw-fly ${fly.tone}`} lang="ja" style={{ "--x": `${fly.from[0]}px`, "--y": `${fly.from[1]}px`, "--tx": `${fly.to[0]}px`, "--ty": `${fly.to[1]}px` } as React.CSSProperties} aria-hidden>{fly.kana}</span>
      )}
      {phase === "slip" && <Finger key={k} flight={flight} at={right} after={key ? 3 : 0.7} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}

// The river, the mountain, the clouds.
const STEPS = [
  <svg key="0" viewBox="0 0 30 20" aria-hidden><path d="M2 8c3.500-4 6.500-4 9.500-1s6 3 9 0 5-3 7.500-1M2 15c3.500-4 6.500-4 9.500-1s6 3 9 0 5-3 7.500-1" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /></svg>,
  <svg key="1" viewBox="0 0 30 20" aria-hidden><path d="M1 19L11.500 2.500q3.500-2 7 0L29 19z" fill="currentColor" /><path d="M9.200 8.500l3-5q2.800-1.400 5.600 0l3 5-2.900-1.400-2.900 2-2.900-2z" fill="#fffdf6" /></svg>,
  <svg key="2" viewBox="0 0 30 20" aria-hidden><path d="M7.500 18.500a5.500 5.500 0 01-.6-10.900A8 8 0 0122 6.300a6.200 6.200 0 01.5 12.200z" fill="currentColor" /></svg>,
];
