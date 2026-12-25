"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { askedTail, hung, isOther, play as playKey, rightKey, tagOf, type Key, type Pane, type Shape } from "@/lib/verbs-model";
import { countQuick, readFolded, sayText, warmSay, writeFolded, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { stop as stopAudio } from "@/lib/client/player";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import { Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import Finger from "./Finger";
import { Turn, Word, labelsOf } from "./bits";

// 千门: a thousand gates stand in a lake, and every now and then one is shut with paper doors, a kana on each. The crane goes
// where the finger goes, and through the right door the glass goes after it, so that whoever is quick never stops. First one
// verb and its endings, then one ending and many verbs; after each of them one looks back, and on the backs of the posts stands
// what was made, and is said, post after post. What slipped stands in the way once more before that.
const TITLE = 1900;
const DWELL = 115; // so long a finger that slides stays on a door before it means it
type Phase = "title" | "ask" | "made" | "slip" | "look" | "out";
const right = (x: Quick) => playKey(x.v, x.tail, rightKey(x.v, x.form));
const gateOf = (x: Quick) => ({ labels: labelsOf(x.v), keys: hung(x.v, "te") });
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function Gates({ deck, shop, flight, hand, onDone }: { deck: Quick[][]; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const [rounds, setRounds] = useState(deck);
  const [at, setAt] = useState<[round: number, k: number]>([0, 0]);
  const [phase, setPhase] = useState<Phase>("title");
  const [bad, setBad] = useState<Key | null>(null);
  const [made, setMade] = useState<Shape | null>(null);
  const [first] = useState(() => !readFolded().gated);
  const items = rounds[at[0]], x = items[Math.min(at[1], items.length - 1)];
  const now = useRef<{ phase: Phase; at: typeof at }>({ phase, at });
  const sheet = useRef<HTMLDivElement>(null);
  const soon = useRef<Key | null>(null); // a door touched in the moment before the sheet asks for it
  const from = useRef(Infinity);
  const here = useRef(false); // slipped at this one
  const skip = useRef(false);
  const tall = useRef(150);
  const alive = useRef(true);
  const cb = useRef(onDone);
  cb.current = onDone;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const then = (secs: number) => new Promise<void>((r) => flight.then(secs, r));
  const to = (p: Phase, a = now.current.at) => {
    now.current = { phase: p, at: a };
    setPhase(p);
    setAt(a);
  };
  useEffect(() => {
    const t = timers.current;
    alive.current = true;
    flight.lake(true);
    void warmSay(deck.flat().map((q) => right(q).ja));
    // First the lake; the gates come up out of it while the name of it is read.
    later(700, () => flight.gates(deck[0].map(gateOf), "gates"));
    later(TITLE, () => to("ask"));
    return () => {
      alive.current = false;
      t.forEach(clearTimeout);
      hand.current = null;
      flight.hurry = 1;
      flight.guide(null);
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current;
    if (!el || phase === "look" || phase === "out") return flight.hung(null);
    flight.hung(el);
    // The doors stay as large as they are, whatever the sheet has on it.
    flight.sheet = tall.current = Math.max(tall.current, flight.hangs);
  });
  // What was just made stays until the next doors can be read, and the time runs from then on.
  useEffect(() => {
    if (phase !== "ask" && phase !== "made") return;
    let raf = 0;
    const early = phase === "ask" ? soon.current : null;
    from.current = Infinity;
    const look = () => {
      if (!flight.legible) return void (raf = requestAnimationFrame(look));
      if (phase === "made") {
        here.current = false;
        setMade(null);
        return to("ask", [at[0], at[1] + 1]);
      }
      from.current = performance.now();
      if (first && !at[0] && !at[1]) flight.hint(rightKey(x.v, x.form));
      soon.current = null;
      if (early) hand.current?.(early);
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, at, flight]);

  function slip(w: Key | null) {
    const fresh = now.current.phase === "ask", good = rightKey(x.v, x.form);
    if (w) (setBad(w), buzz(2));
    flight.rebuff(w, good, fresh);
    if (!fresh) return;
    here.current = true;
    verdict("wrong", true);
    shop.update((p) => countQuick(p, x, null));
    // It stands in the way once more.
    if (items.filter((q) => q === x).length < 2 && items.length < 9) {
      setRounds(rounds.map((r, i) => (i === at[0] ? [...r, x] : r)));
      flight.gates([gateOf(x)], "gates");
    }
    to("slip");
  }
  // also: the door there by now, where the finger set out for one that has moved on since.
  function press(w: Pane | null, also: Pane | null = null) {
    const p = now.current.phase;
    if (p === "look") return void ((skip.current = true), stopAudio());
    if (also === rightKey(x.v, x.form)) w = also;
    if (!w || isOther(w) || now.current.at !== at) return;
    if (p === "made" && flight.legible) return void (soon.current = w);
    if ((p !== "ask" && p !== "slip") || !flight.legible) return;
    void flight.sound();
    const said = right(x);
    if (playKey(x.v, x.tail, w).kana !== said.kana) return slip(w);
    const ms = Number.isFinite(from.current) ? Math.max(200, performance.now() - from.current) : 200;
    if (!here.current) shop.update((q) => countQuick(q, x, ms));
    flight.dart(w, at[1] * 2 + 1, !here.current);
    verdict("right", true, false);
    buzz();
    setBad(null);
    setMade(said);
    void sayText(said.src);
    if (at[1] + 1 < items.length) return to("made");
    to("look");
    void back();
  }
  // Round, and the words one after the other; a tap is enough of it.
  async function back() {
    const all = [...new Map(items.map((q) => [right(q).ja, right(q).src])).entries()].slice(0, 8);
    skip.current = false;
    await Promise.all([then(0.6), wait(500)]);
    if (!alive.current) return;
    flight.lookBack(all.map(([ja]) => plain(ja)));
    await then(1.75);
    for (let i = 0; i < all.length && alive.current; i++) {
      flight.carve(i);
      if (skip.current) continue;
      await then(0.22);
      if (!skip.current) await Promise.race([sayText(all[i][1]), wait(2600)]);
      if (!skip.current) await then(0.16);
    }
    await then(skip.current ? 0.5 : 0.9);
    if (!alive.current) return;
    here.current = false;
    setMade(null);
    if (at[0] + 1 < rounds.length) {
      flight.gates(rounds[at[0] + 1].map(gateOf), "gates");
      return to("ask", [at[0] + 1, 0]);
    }
    writeFolded({ gated: 1 });
    to("out");
    flight.moveOn(true);
    const gone = () => (flight.gated ? void (alive.current && requestAnimationFrame(gone)) : flight.then(0.7, () => alive.current && cb.current()));
    gone();
  }
  const latest = useRef(press);
  latest.current = press;
  useEffect(() => {
    hand.current = (w) => latest.current(w);
  }, [hand]);

  // ---- The finger ----
  const over = useRef<{ k: Pane | null; t?: ReturnType<typeof setTimeout> }>({ k: null });
  const rest = useRef<{ at: typeof at; k: Pane | null } | null>(null); // where the finger still lay from the last door when these came
  const down = (e: React.PointerEvent) => {
    const k = flight.pick(e.clientX, e.clientY);
    flight.touched();
    flight.guide(e.clientX, e.clientY);
    clearTimeout(over.current.t);
    over.current = { k };
    press(k, flight.pick(e.clientX, e.clientY, false));
  };
  const move = (e: React.PointerEvent) => {
    flight.guide(e.clientX, e.clientY);
    if (!e.buttons) return;
    const { clientX: X, clientY: Y } = e, k = flight.pick(X, Y);
    if (k === over.current.k) return;
    clearTimeout(over.current.t);
    if (rest.current?.at !== now.current.at) rest.current = { at: now.current.at, k };
    else if (k !== rest.current.k) rest.current.k = null;
    // Not meant for this one, until it has been somewhere else.
    over.current = { k, t: k && k !== rest.current.k ? setTimeout(() => latest.current(k, flight.pick(X, Y, false)), DWELL) : undefined };
  };
  const up = (e: React.PointerEvent) => {
    clearTimeout(over.current.t);
    over.current = { k: null };
    if (e.pointerType !== "mouse") flight.guide(null);
  };

  // Each as wide as what it says, and all of it as small as the longest row needs.
  const row = at[0] % 2, steps = items.map((q) => (row ? plain(q.v.src) : tagOf(q.form) || askedTail(q.tail)));
  const good = phase === "made" || phase === "look";
  return (
    <>
      <div className="fw-flick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div ref={sheet} className={`fw-card volley gates ${phase}`} aria-live="polite">
        {phase === "title" ? <h2 className="fw-shout">千门</h2> : (
          <>
            <p className="kg-ja fw-quick" key={`${at}`} lang="ja">
              <Word v={x.v} tail={x.tail} s={made ?? (bad ? playKey(x.v, x.tail, bad) : undefined)} look={made ? "good" : bad ? "bad" : "ask"} />
              {!made && tagOf(x.form) && <span className="fw-chip tail" lang="zh-Hans">{tagOf(x.form)}</span>}
            </p>
            {phase === "slip" ? <Turn v={x.v} tail={x.tail} was={bad} /> : <p className="fw-zh" lang="zh-Hans">{x.v.zh}</p>}
            {phase !== "slip" && (
              <ol className="fw-steps" aria-label={`${at[1] + 1} / ${items.length}`} style={{ "--k": steps.reduce((n, t) => n + t.length, 0), "--m": steps.length } as React.CSSProperties}>
                {steps.map((t, i) => (
                  <li key={i} className={i < at[1] + +good ? "done" : i === at[1] ? "now" : ""} style={{ flexGrow: t.length }}>
                    {i < at[1] + +good ? <Tick /> : <span lang={!row && tagOf(items[i].form) ? "zh-Hans" : "ja"}>{t}</span>}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
      {(phase === "ask" || phase === "slip") && <Finger key={`${at}${phase}`} flight={flight} at={rightKey(x.v, x.form)} after={phase === "slip" ? (bad ? 2.4 : 0.6) : first && !at[0] && !at[1] ? 0.3 : 9} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}
