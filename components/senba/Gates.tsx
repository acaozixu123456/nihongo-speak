"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { FINE_MS, hung, isOther, play as playKey, rightKey, tagOf, type Key, type Pane, type Shape } from "@/lib/verbs-model";
import { countQuick, readFolded, sayText, warmSay, writeFolded, type GateRun, type Quick, type Verbs as Shop } from "@/lib/client/verbs";
import { stop as stopAudio } from "@/lib/client/player";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import type { Hand } from "./Ask";
import Finger from "./Finger";
import { Turn, Word, labelsOf } from "./bits";

// 千门: a thousand gates stand in a lake, and every now and then one is shut with paper doors, a kana on each. The crane goes
// where the finger goes, and through the right door the glass goes after it, so that whoever is quick never stops. Over the
// doors burns a flame: it sinks while one waits, and faster from door to door; every right door feeds it. When it is out, that
// was the last. What slipped stands in the way once more, three doors on. At the end one looks back once: at the words that
// came slowly, and then from high over the lake at all the gates that were flown through, lit from the first to the last.
const TITLE = 1900;
const DWELL = 115; // so long a finger that slides stays on a door before it means it
const AHEAD = 3; // so many walls stand in the way at any time
const LEAST = 6, MOST = 60; // so many doors there are at the least, and at the most
const QUICKER = 1.065; // from door to door the flame sinks that much faster
type Phase = "title" | "ask" | "made" | "slip" | "look" | "rise" | "out";
const right = (x: Quick) => playKey(x.v, x.tail, rightKey(x.v, x.form));
const gateOf = (x: Quick) => ({ labels: labelsOf(x.v), keys: hung(x.v, "te") });
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function Gates({ run, shop, flight, hand, onDone }: { run: GateRun; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const [items, setItems] = useState(() => Array.from({ length: AHEAD }, run.next));
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>("title");
  const [bad, setBad] = useState<Key | null>(null);
  const [made, setMade] = useState<Shape | null>(null);
  const [was] = useState(readFolded);
  const first = !was.gated && !at;
  const x = items[at];
  const now = useRef<{ phase: Phase; at: number }>({ phase, at });
  const sheet = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLElement>(null);
  const soon = useRef<Key | null>(null); // a door touched in the moment before the sheet asks for it
  const from = useRef(Infinity);
  const here = useRef(false); // slipped at this one
  const hard = useRef(new Map<string, { src: string; ja: string; ms: number }>()); // what slipped, or came slowly
  const skip = useRef(false);
  const tall = useRef(0);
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
    void warmSay(items.map((q) => right(q).ja));
    // First the lake; the gates come up out of it while the name of it is read.
    later(700, () => {
      flight.gates(items.map(gateOf), "gates");
      flight.far(was.far);
    });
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
    if (!el || phase === "look" || phase === "rise" || phase === "out") return flight.hung(null);
    flight.hung(el);
    // The doors stay as large as they are, whatever the sheet has on it.
    flight.sheet = tall.current = Math.max(tall.current, flight.hangs);
  });
  // How many gates it is by now; and at the end, as many as are lit again.
  useEffect(() => {
    if (phase === "title" || phase === "look") return;
    let raf = 0, n = -1;
    const tick = () => {
      const all = flight.passed, m = phase === "rise" ? Math.round(all * flight.relit) : all;
      if (far.current && m !== n) {
        far.current.textContent = String((n = m));
        far.current.parentElement!.classList.toggle("best", flight.beaten && (phase !== "rise" || m > was.far));
      }
      // The sheet comes down with the light.
      if (phase === "rise") sheet.current?.classList.toggle("lit", flight.relit > 0);
      if (phase !== "out") raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [phase, flight, was]);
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
        return to("ask", at + 1);
      }
      from.current = performance.now();
      if (first) flight.hint(rightKey(x.v, x.form));
      else flight.burn(run.life / QUICKER ** at, at < LEAST ? 0.07 : 0);
      soon.current = null;
      if (early) hand.current?.(early);
    };
    raf = requestAnimationFrame(look);
    return () => (cancelAnimationFrame(raf), flight.burn(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, at, flight]);

  const note = (ms: number) => {
    const s = right(x), o = hard.current.get(s.ja);
    if (!o || o.ms < ms) hard.current.set(s.ja, { src: s.src, ja: s.ja, ms });
  };
  function slip(w: Key | null) {
    const fresh = now.current.phase === "ask", good = rightKey(x.v, x.form);
    if (w) (setBad(w), buzz(2));
    flight.rebuff(w, good, fresh);
    if (!fresh) return;
    here.current = true;
    verdict("wrong", true);
    shop.update((p) => countQuick(p, x, null));
    note(1e6 - at);
    flight.feed(-0.15);
    run.again(x);
    to("slip");
  }
  // also: the door there by now, where the finger set out for one that has moved on since.
  function press(w: Pane | null, also: Pane | null = null) {
    const p = now.current.phase;
    if (p === "look" || p === "rise") return void ((skip.current = true), stopAudio());
    if (also === rightKey(x.v, x.form)) w = also;
    if (!w || isOther(w) || now.current.at !== at) return;
    if (p === "made" && flight.legible) return void (soon.current = w);
    if ((p !== "ask" && p !== "slip") || !flight.legible) return;
    void flight.sound();
    const said = right(x);
    if (playKey(x.v, x.tail, w).kana !== said.kana) return slip(w);
    const ms = Number.isFinite(from.current) ? Math.max(200, performance.now() - from.current) : 200, out = at + 1 >= MOST || (at + 1 >= LEAST && flight.flame <= 0);
    if (!here.current) (shop.update((q) => countQuick(q, x, ms)), ms > FINE_MS && note(ms));
    flight.dart(w, at * 2 + 1, !here.current);
    flight.feed(out ? 0 : here.current ? 0.12 : 0.34);
    verdict("right", true, false);
    buzz();
    setBad(null);
    setMade(said);
    void sayText(said.src);
    if (out) {
      flight.shutGates();
      to("look");
      return void back();
    }
    const q = run.next();
    setItems([...items, q]);
    flight.gates([gateOf(q)], "gates");
    void warmSay([right(q).ja]);
    to("made");
  }
  // Round, once: the words that came slowly, and then all of the way from above. A tap is enough of either.
  async function back() {
    const slow = [...hard.current.values()].sort((a, b) => b.ms - a.ms).slice(0, 3);
    skip.current = false;
    await Promise.all([then(0.6), wait(500)]);
    if (slow.length && alive.current) {
      flight.lookBack(slow.map((s) => plain(s.ja)));
      await then(1.65);
      for (let i = 0; i < slow.length && alive.current && !skip.current; i++) {
        flight.carve(i);
        await then(0.3);
        if (!skip.current) await Promise.race([sayText(slow[i].src), wait(2600)]);
        if (!skip.current) await then(0.2);
      }
    }
    if (!alive.current) return;
    skip.current = false;
    flight.riseUp();
    to("rise");
    writeFolded({ gated: 1, far: Math.max(was.far, flight.passed) });
    await new Promise<void>((r) => {
      let left = 1.9;
      const tick = () => {
        if (!alive.current || skip.current || (flight.relit >= 1 && (left -= 0.1) <= 0)) return r();
        flight.then(0.1, tick);
      };
      tick();
    });
    if (!alive.current) return;
    to("out");
    flight.moveOn();
    const gone = () => (flight.gated ? void (alive.current && requestAnimationFrame(gone)) : flight.then(0.5, () => alive.current && cb.current()));
    gone();
  }
  const latest = useRef(press);
  latest.current = press;
  useEffect(() => {
    hand.current = (w) => latest.current(w);
  }, [hand]);

  // ---- The finger ----
  const over = useRef<{ k: Pane | null; t?: ReturnType<typeof setTimeout> }>({ k: null });
  const rest = useRef<{ at: number; k: Pane | null } | null>(null); // where the finger still lay from the last door when these came
  const down = (e: React.PointerEvent) => {
    const k = flight.pick(e.clientX, e.clientY);
    flight.touched();
    flight.guide(e.clientX, e.clientY);
    clearTimeout(over.current.t);
    over.current = { k };
    rest.current = { at: now.current.at, k: null };
    press(k, flight.pick(e.clientX, e.clientY, false));
  };
  const move = (e: React.PointerEvent) => {
    flight.guide(e.clientX, e.clientY);
    if (!e.buttons) return;
    const { clientX: X, clientY: Y } = e, k = flight.pick(X, Y);
    if (rest.current?.at !== now.current.at) rest.current = { at: now.current.at, k: over.current.k };
    if (k === over.current.k) return;
    clearTimeout(over.current.t);
    if (k !== rest.current.k) rest.current.k = null;
    // Not meant for this one, until it has been somewhere else.
    over.current = { k, t: k && k !== rest.current.k ? setTimeout(() => latest.current(k, flight.pick(X, Y, false)), DWELL) : undefined };
  };
  const up = (e: React.PointerEvent) => {
    clearTimeout(over.current.t);
    over.current = { k: null };
    if (e.pointerType !== "mouse") flight.guide(null);
  };

  const end = phase === "rise" || phase === "out";
  return (
    <>
      <div className="fw-flick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div ref={sheet} className={`fw-card volley gates ${phase}`} aria-live="polite">
        {phase === "title" ? <h2 className="fw-shout">千门</h2> : end ? (
          <>
            <h2 className="fw-shout"><b ref={far}>0</b><span>门</span></h2>
            {was.far > 0 && <p className="fw-zh"><i>最远 {was.far}</i><b>新纪录</b></p>}
          </>
        ) : (
          <>
            <p className="kg-ja fw-quick" key={at} lang="ja">
              <Word v={x.v} tail={x.tail} s={made ?? (bad ? playKey(x.v, x.tail, bad) : undefined)} look={made ? "good" : bad ? "bad" : "ask"} />
              {!made && tagOf(x.form) && <span className="fw-chip tail" lang="zh-Hans">{tagOf(x.form)}</span>}
            </p>
            {phase === "slip" ? <Turn v={x.v} tail={x.tail} was={bad} /> : <p className="fw-zh" lang="zh-Hans">{x.v.zh}</p>}
          </>
        )}
      </div>
      {(phase === "ask" || phase === "slip") && <Finger key={`${at}${phase}`} flight={flight} at={rightKey(x.v, x.form)} after={phase === "slip" ? (bad ? 2.4 : 0.6) : first ? 0.3 : 9} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
      {(phase === "ask" || phase === "made" || phase === "slip") && <div className="fw-combo fw-far"><b ref={far} /><span>门</span></div>}
    </>
  );
}
