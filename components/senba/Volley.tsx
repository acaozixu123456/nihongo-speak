"use client";

import { useEffect, useRef, useState } from "react";
import { hung, isOther, play as playKey, rightKey, tagOf, type Key, type Pane, type Shape } from "@/lib/verbs-model";
import { countQuick, sayText, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import type { Hand } from "./Ask";
import { RuleRows, Turn, Word, labelsOf } from "./bits";

// 连发: rack after rack against the clock, one verb to each, flown through as fast as they are answered, while a dragon of
// blank paper waits ahead: each answer paints one part of it, and the last opens its eyes (画龙点睛). In the middle of a
// flight it ends with that; when it is flown for the record, sixty seconds, one dragon comes after another.
const READY = 2300; // it has to be seen coming up first
const BEAT = 1350; // and after each answer there is nothing but the dragon, with one more part of it in colour
export default function Volley({ deck, secs, parts, record, shop, flight, hand, onDone }: {
  deck: Quick[];
  secs: number; // for the record all that passes; otherwise only while there is something to answer
  parts: number; // answers to one dragon
  record?: boolean;
  shop: Shop;
  flight: Flight;
  hand: Hand;
  onDone: (score: number, missed: Quick[], dragons: number) => void;
}) {
  const [k, setK] = useState(0);
  const [score, setScore] = useState(0);
  const [bad, setBad] = useState<Key | null>(null);
  const [go, setGo] = useState(false);
  const [open, setOpen] = useState(false); // the first towers are there
  const [live, setLive] = useState(-1); // the question whose windows can be read
  const [over, setOver] = useState<"" | "time" | "done">("");
  const [done, setDone] = useState(0); // parts painted, of all the dragons
  const [made, setMade] = useState<Shape | null>(null); // what has just been said, while one flies through it
  const from = useRef(0);
  const got = useRef(0);
  const painted = useRef(0);
  const missed = useRef<Quick[]>([]);
  const busy = useRef(false);
  const sheet = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  const x = deck[k % deck.length];

  useEffect(() => {
    flight.rush(true, !record);
    // As high as it will be with a question on it.
    flight.sheet = sheet.current!.offsetTop + Math.max(142, sheet.current!.offsetHeight);
    flight.dragon(shop.p.dragons ?? 0);
    const a = setTimeout(() => setGo(true), READY);
    return () => {
      clearTimeout(a);
      flight.rush(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  const running = record ? open : live === k && !made && !over, left = useRef(secs * 1000);
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now(), t = setTimeout(() => setOver((o) => o || "time"), left.current);
    return () => {
      left.current -= performance.now() - t0;
      clearTimeout(t);
    };
  }, [running]);
  // Painted to the end, it flies over us first; otherwise it goes under again.
  useEffect(() => {
    if (!over) return;
    if (over === "time") flight.dragonGoes();
    const t = setTimeout(() => cb.current(got.current, missed.current, Math.floor(painted.current / parts)), over === "done" ? 5400 : 2600);
    return () => clearTimeout(t);
  }, [over, flight, parts]);
  // The question and its towers are there at the same moment.
  useEffect(() => {
    if (!go || over || made) return;
    flight.ask(labelsOf(x.v), { quick: true, keys: hung(x.v, x.form) });
    busy.current = false;
    let raf = 0;
    const look = () => {
      if (!flight.legible) return void (raf = requestAnimationFrame(look));
      from.current = performance.now();
      setOpen(true);
      setLive(k);
    };
    from.current = Infinity;
    look();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, go, over, flight, made]);
  const next = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(next.current), []);

  const press = useRef<(key: Pane | null) => void>(() => {});
  press.current = (key) => {
    if (!key || isOther(key) || (record ? !open : live !== k) || over || busy.current) return;
    const right = rightKey(x.v, x.form);
    const said = playKey(x.v, x.tail, right);
    if (key === right || playKey(x.v, x.tail, key).kana === said.kana) {
      busy.current = true;
      const n = ++painted.current, last = n % parts === 0;
      setDone(n);
      const t = flight.right(key, { grade: bad ? "ok" : "fast", fixed: !!bad, stroke: last ? 1 : (n % parts) / parts, more: record });
      flight.pluck(got.current);
      buzz();
      if (!bad) {
        verdict("right", true, false);
        got.current++;
        setScore(got.current);
        const took = Math.max(200, performance.now() - from.current);
        shop.update((p) => countQuick(p, x, took));
      }
      if (last) shop.update((p) => ({ ...p, dragons: (p.dragons ?? 0) + 1 }));
      if (last && !record) setOver("done");
      setMade(said);
      setBad(null);
      next.current = setTimeout(() => {
        setMade(null);
        setK(k + 1);
      }, t * 1000 + (record ? 40 : BEAT));
    } else {
      buzz(2);
      if (bad) return flight.again(key);
      flight.wrong(null, [right]);
      flight.again(key);
      verdict("wrong", true, false);
      missed.current.push(x);
      shop.update((p) => countQuick(p, x, null));
      setBad(key);
    }
  };
  useEffect(() => {
    hand.current = (key) => press.current(key);
    return () => {
      hand.current = null;
    };
  }, [hand]);
  return (
    <>
      <div ref={sheet} className={`fw-card volley${over === "done" ? " off" : !open ? " rise" : !record && !over && (made || live !== k) ? ` gone${made ? " late" : ""}` : ""}`}>
        <div className={`fw-fuse${open && over !== "done" ? " even" : ""}`} style={{ "--secs": `${secs}s`, "--run": running ? "running" : "paused" } as React.CSSProperties}><i /></div>
        {!open ? <h2 className="fw-shout">画龙点睛</h2> : over ? <h2 className="fw-shout">{record ? `${score} 连` : `${done} / ${parts}`}</h2> : (
          <>
            <p className="kg-ja fw-quick" key={`q${k}${record || live === k}`} lang="ja"><Word v={x.v} tail={x.tail} s={made ?? (bad ? playKey(x.v, x.tail, bad) : undefined)} look={made ? "good" : bad ? "bad" : "ask"} />{!made && tagOf(x.form) && <span className="fw-chip tail" lang="zh-Hans">{tagOf(x.form)}</span>}</p>
            {bad ? <Turn v={x.v} tail={x.tail} was={bad} /> : <p className="fw-zh" lang="zh-Hans">{x.v.zh}</p>}
            <p className="fw-pips" aria-label={`${done % parts} / ${parts}`}><DragonSign />{Array.from({ length: parts }, (_, i) => <i key={i} className={i < (made && done % parts === 0 ? parts : done % parts) ? "on" : ""} />)}</p>
          </>
        )}
      </div>
      {record && open && !over && <b className="fw-count" key={done} aria-live="polite">{score}</b>}
    </>
  );
}

export const DragonSign = () => (
  <svg viewBox="0 0 40 30" width="33" height="25" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 24c5 4 10 1 10-4s4-9 9-6 3 9 8 9 7-5 5-10" stroke="#e5482d" strokeWidth="5" />
    <path d="M3 24c5 4 10 1 10-4s4-9 9-6 3 9 8 9 7-5 5-10" stroke="#ffc55a" strokeWidth="1.4" />
    <path d="M29 12c0-5 3-8 7-7l3 3-2 5-5 2z" fill="#e5482d" stroke="#e5482d" strokeWidth="1.5" />
    <path d="M31 6l-4-4M35 5l-1-4" stroke="#ffc55a" strokeWidth="2" />
    <circle cx="35" cy="8.500" r="1.300" fill="#fff" />
  </svg>
);
export const Missed = ({ list }: { list: Quick[] }) =>
  list.length ? <RuleRows rows={[...new Map(list.map((m) => [m.v.id, { v: m.v, tail: m.tail }])).values()].slice(0, 5)} onHear={sayText} /> : null;
