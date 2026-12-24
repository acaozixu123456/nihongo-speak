"use client";

import { useEffect, useRef, useState } from "react";
import { hung, play as playKey, rightKey, tagOf, whyWrong, type Key } from "@/lib/verbs-model";
import { countQuick, sayText, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import type { Hand } from "./Ask";
import { RuleRows, Tiles, Why, Word, labelsOf } from "./bits";

// 连发: rack after rack against the clock, one verb to each, flown through as fast as they are answered. secs: twelve
// in the middle of a flight, sixty when it is flown for the record.
export default function Volley({ deck, secs, shop, flight, hand, onDone }: {
  deck: Quick[];
  secs: number;
  shop: Shop;
  flight: Flight;
  hand: Hand;
  onDone: (score: number, missed: Quick[]) => void;
}) {
  const [k, setK] = useState(0);
  const [score, setScore] = useState(0);
  const [bad, setBad] = useState<Key | null>(null);
  const [go, setGo] = useState(false);
  const [over, setOver] = useState(false);
  const [flash, setFlash] = useState<{ id: number; src: string } | null>(null);
  const from = useRef(0);
  const got = useRef(0);
  const missed = useRef<Quick[]>([]);
  const wait = useRef<Key | null>(null); // touched before the next rack was there
  const busy = useRef(false);
  const sheet = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  const x = deck[k % deck.length];

  useEffect(() => {
    flight.rush(true);
    flight.sheet = sheet.current!.offsetTop + sheet.current!.offsetHeight;
    const a = setTimeout(() => setGo(true), 900);
    const b = setTimeout(() => setOver(true), 900 + secs * 1000);
    const c = setTimeout(() => cb.current(got.current, missed.current), 900 + secs * 1000 + 1500);
    return () => {
      [a, b, c].forEach(clearTimeout);
      flight.rush(false);
    };
  }, [flight, secs]);
  // The next rack goes up once the crane is through this one.
  useEffect(() => {
    if (!go || over) return;
    from.current = performance.now();
    const t = setTimeout(() => {
      flight.ask(labelsOf(x.v), { quick: true, keys: hung(x.v, x.form) });
      busy.current = false;
      const w = wait.current;
      wait.current = null;
      if (w) press.current(w);
    }, busy.current ? 290 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, go, over, flight]);

  const press = useRef<(key: Key) => void>(() => {});
  press.current = (key) => {
    if (!go || over) return;
    if (busy.current) return void (wait.current = key);
    const right = rightKey(x.v, x.form);
    const made = playKey(x.v, x.tail, right);
    if (key === right || playKey(x.v, x.tail, key).kana === made.kana) {
      busy.current = true;
      flight.right(key, { grade: bad ? "ok" : "fast", fixed: !!bad });
      flight.pluck(got.current);
      buzz();
      if (!bad) {
        verdict("right", true, false);
        got.current++;
        setScore(got.current);
        const took = performance.now() - from.current;
        shop.update((p) => countQuick(p, x, took));
      }
      setFlash({ id: k, src: made.src });
      setBad(null);
      setK(k + 1);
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
      <div ref={sheet} className={`fw-card volley${go ? "" : " ready"}`}>
        <div className={`fw-fuse${go ? " even" : ""}`} style={{ "--secs": `${secs}s` } as React.CSSProperties}><i /></div>
        {!go ? <h2 className="fw-shout">连发</h2> : over ? <h2 className="fw-shout">{score} 连</h2> : (
          <>
            <p className="kg-ja fw-quick" key={`q${k}`} lang="ja"><Word v={x.v} tail={x.tail} s={bad ? playKey(x.v, x.tail, bad) : undefined} look={bad ? "bad" : "ask"} />{tagOf(x.form) && <span className="fw-chip tail" lang="zh-Hans">{tagOf(x.form)}</span>}</p>
            <p className={bad ? "fw-why" : "fw-zh"} lang="zh-Hans">{bad ? <Why text={whyWrong(x.v, x.tail, bad)} /> : x.v.zh}</p>
          </>
        )}
      </div>
      {go && <div className="fw-count" key={score} aria-live="polite"><b>{score}</b></div>}
      <p className="fw-flash" key={`f${flash?.id}`} lang="ja">{flash && <Tiles src={flash.src} />}</p>
    </>
  );
}

export const Missed = ({ list }: { list: Quick[] }) =>
  list.length ? <RuleRows rows={[...new Map(list.map((m) => [m.v.id, { v: m.v, tail: m.tail }])).values()].slice(0, 5)} onHear={sayText} /> : null;
