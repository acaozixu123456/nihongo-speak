"use client";

import { useEffect, useRef, useState } from "react";
import { play as playKey, rightKey, type Key } from "@/lib/verbs-model";
import { countQuick, sayText, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import { whyWrong } from "@/lib/verbs-model";
import { Night } from "@/lib/matsuri/night";
import Cat from "./Cat";
import Keys, { labelsOf, type Lit } from "./Keys";
import { FormName, RuleRows, Tiles, Why } from "./bits";

// 连发: verb after verb against the clock, every right key a shell at once, each one note higher. secs: ten in the
// middle of a night, sixty when it is played for the record.
export default function Volley({ deck, secs, shop, night, onScore, onDone }: {
  deck: Quick[];
  secs: number;
  shop: Shop;
  night: Night;
  onScore?: (n: number) => void;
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
  const cb = useRef(onDone);
  cb.current = onDone;
  const x = deck[k % deck.length];

  useEffect(() => {
    night.rush(true);
    const a = setTimeout(() => {
      setGo(true);
      from.current = performance.now();
    }, 900);
    const b = setTimeout(() => setOver(true), 900 + secs * 1000);
    const c = setTimeout(() => cb.current(got.current, missed.current), 900 + secs * 1000 + 1500);
    return () => {
      [a, b, c].forEach(clearTimeout);
      night.rush(false);
    };
  }, [night, secs]);
  useEffect(() => {
    from.current = performance.now();
  }, [k]);

  function press(key: Key, el: HTMLElement) {
    if (!go || over) return;
    const right = rightKey(x.v, x.form);
    const made = playKey(x.v, x.tail, right);
    if (key === right || playKey(x.v, x.tail, key).kana === made.kana) {
      night.volley(got.current, key, Night.place(el));
      buzz();
      if (!bad) {
        verdict("right", true, false);
        got.current++;
        setScore(got.current);
        onScore?.(got.current);
        const took = performance.now() - from.current;
        shop.update((p) => countQuick(p, x, took));
      }
      setFlash({ id: k, src: made.src });
      setBad(null);
      setK(k + 1);
    } else {
      night.band?.fx("thud", 0.5);
      buzz(2);
      if (!bad) {
        verdict("wrong", true, false);
        missed.current.push(x);
        shop.update((p) => countQuick(p, x, null));
      }
      setBad(key);
    }
  }
  const lit: Lit = bad ? { [bad]: "bad", [rightKey(x.v, x.form)]: "hint" } : {};
  return (
    <>
      <div className="hn-count" key={score} aria-live="polite"><b>{score}</b><span>发</span></div>
      <div className={`hn-card volley${go ? "" : " ready"}`}>
        <Cat mood={score > 3 ? "wow" : "watch"} spb={(night.band?.spb ?? 0.55) / 2} />
        <div className={`hn-fuse${go ? " even" : ""}`} style={{ "--secs": `${secs}s` } as React.CSSProperties}><i /></div>
        {!go ? <h2 className="hn-shout">连发</h2> : over ? <h2 className="hn-shout">{score} 发</h2> : (
          <>
            <p className="hn-flash" key={flash?.id} lang="ja">{flash && <Tiles src={flash.src} />}</p>
            <p className="kg-ja hn-quick" key={`q${k}`} lang="ja"><Tiles src={x.v.src} /><span className="hn-chip tail"><FormName f={x.form} /></span></p>
            <p className={bad ? "hn-why" : "hn-zh"} lang="zh-Hans">{bad ? <Why text={whyWrong(x.v, x.tail, bad)} /> : x.v.zh}</p>
          </>
        )}
      </div>
      <div className="hn-act" />
      <Keys labels={labelsOf(go && !over ? x.v : null)} lit={lit} press={press} />
    </>
  );
}

export const Missed = ({ list }: { list: Quick[] }) =>
  list.length ? <RuleRows rows={[...new Map(list.map((m) => [m.v.id, { v: m.v, tail: m.tail }])).values()].slice(0, 5)} onHear={sayText} /> : null;
