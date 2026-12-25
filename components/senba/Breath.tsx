"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { putIn, towersOf, turnedLink, whyLink, type Link } from "@/lib/verbs-chain";
import { isOther, type Key, type Pane } from "@/lib/verbs-model";
import { breathed, countCell, warmSay, type Chain, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import { Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import { Grow } from "./Climb";
import Finger from "./Finger";
import { Turns } from "./bits";
import { kanaOf, useTell } from "./tell";

// 一气呵成: on the sheet a verb and what is to be said with it, 行く and 当时不想去. Three towers stand one behind the other on a
// lake: き in the first, く in the second, かっ in the third, a tap each, and a line of light goes through them, the glass
// after it, and the crane flies after them in one breath: 行きたくなかった. Three words; before the last of them flies, all
// of the line is seen from above. Whoever has seen enough taps, and it is over at once.
const TITLE = 1900;
const QUICK = 1500; // for each window
type Phase = "title" | "ask" | "made" | "slip" | "fly" | "told";

export default function Breath({ deck, shop, flight, hand, onDone }: { deck: Chain[]; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const [n, setN] = useState(0);
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    flight.lake(true);
    void warmSay(deck.map((c) => c.links.at(-1)!.ja));
    return () => {
      hand.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  const next = () => {
    if (n + 1 < deck.length) return setN(n + 1);
    flight.lake(false);
    cb.current();
  };
  return <One key={n} chain={deck[n]} n={n} of={deck.length} shop={shop} flight={flight} hand={hand} onDone={next} />;
}

function One({ chain, n, of, shop, flight, hand, onDone }: { chain: Chain; n: number; of: number; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const { v, links } = chain, end = links.length, goal = links[end - 1];
  const [phase, setPhase] = useState<Phase>(n ? "ask" : "title");
  const [k, setK] = useState(0);
  const [bad, setBad] = useState<{ key: Key; hit: string; tail: string } | null>(null);
  const [quick, setQuick] = useState(false);
  const now = useRef(phase);
  const soon = useRef<Key | null>(null); // a window touched in the moment before the sheet asks for it
  const sheet = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const from = useRef(Infinity);
  const took = useRef(0);
  const slips = useRef(0);
  const here = useRef(false); // slipped at this window
  const cb = useRef(onDone);
  cb.current = onDone;
  const gone = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const { tell, still } = useTell(chain, flight);
  const l: Link = links[Math.min(k, end - 1)];
  const to = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  useEffect(() => {
    const t = timers.current;
    gone.current = false;
    flight.kitted();
    // First the lake; its towers come up while the name of it is read.
    later(n ? 0 : 900, () => flight.row(links.map((x) => towersOf(x)), `breath${n}`));
    if (!n) later(TITLE, () => to("ask"));
    return () => {
      t.forEach(clearTimeout);
      gone.current = true;
      flight.hurry = 1;
      still();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current;
    if (!el || phase === "fly" || phase === "told") return flight.hung(phase === "told" ? el : null);
    flight.hung(el);
    flight.sheet = flight.hangs;
  });
  // What was just made is there until the next windows can be read.
  useEffect(() => {
    if (phase !== "made") return;
    let raf = 0;
    const look = () => {
      if (!flight.legible) return void (raf = requestAnimationFrame(look));
      setK((n) => n + 1);
      setPhase("ask");
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
  }, [phase, flight]);
  // The time runs from when the windows can be read.
  useEffect(() => {
    if (phase !== "ask") return;
    let raf = 0;
    // Answers count from here on, not a moment earlier: they would be held against the question before.
    now.current = "ask";
    const early = soon.current;
    soon.current = null;
    if (early) queueMicrotask(() => hand.current?.(early));
    from.current = Infinity;
    const look = () => (flight.legible ? void (from.current = performance.now()) : void (raf = requestAnimationFrame(look)));
    look();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, k, flight]);

  const keep = (ms: number | null) => l.cell && shop.update((p) => countCell(p, l.cell!.form, l.cell!.fam, ms));
  function slip(w: Key | null) {
    here.current = true;
    slips.current++;
    if (w) setBad({ key: w, ...putIn(l, w) });
    flight.snag(w, [l.key], true);
    verdict("wrong", true);
    buzz(2);
    keep(null);
    to("slip");
  }
  function press(w: Pane | null) {
    if (now.current === "fly" || now.current === "told") return void (flight.hurry = 4);
    if (w && !isOther(w) && now.current === "made" && flight.legible) return void (soon.current = w);
    if (!w || isOther(w) || (now.current !== "ask" && now.current !== "slip") || !flight.legible) return;
    void flight.sound();
    if (putIn(l, w).ja !== l.ja) return now.current === "slip" ? flight.snag(w, [l.key], false) : slip(w);
    const ms = Number.isFinite(from.current) ? Math.max(200, performance.now() - from.current) : 200;
    if (!here.current) {
      took.current += ms;
      keep(ms);
    }
    here.current = false;
    setBad(null);
    flight.pass(w);
    buzz();
    if (k + 1 < end) return to("made");
    // All of it: through, and before the last of them up, to see it.
    const clean = !slips.current, fast = clean && took.current < QUICK * end;
    verdict("right", true);
    breathed(chain, clean);
    const last = n + 1 === of, at = flight.breathe(kanaOf(chain, end), [...plain(goal.base)].length, { grade: fast ? "fast" : clean ? "fine" : "ok", fixed: !clean, secs: last ? 3 : 1.6 }, !last), through = at[at.length - 1];
    const then = (secs: number, f: () => void) => flight.then(secs, () => gone.current || f());
    setQuick(fast);
    setK(end);
    to(last ? "fly" : "told");
    then(last ? through + 0.4 : 0.25, () => void tell(end));
    if (last) then(through + 0.6, () => to("told"));
    then(through + (last ? 2.9 : 1.35), () => cb.current());
  }
  useEffect(() => {
    hand.current = press;
  });

  const long = Math.max(...links.map((x) => Math.max([...plain(x.base)].length + 1.9 + x.add.length, [...x.ja].length + 0.6)));
  const told = phase === "told", made = phase === "made";
  return (
    <>
      <div ref={sheet} className={`fw-card volley climb breath ${phase}${n + 1 === of ? " late" : ""}`} aria-live="polite">
        {phase === "title" ? <h2 className="fw-shout">一气呵成</h2> : phase === "fly" ? null : (
          <>
            <p className="fw-mean" lang="zh-Hans"><b>{goal.zh}</b>{told && <em><Tick /></em>}</p>
            <p className="kg-ja fw-grow" lang="ja" style={{ "--fs": `min(${Math.min(33, 332 / long).toFixed(1)}px, ${(79 / long).toFixed(2)}vw)` } as React.CSSProperties}>
              <Grow l={l} s={told ? goal : made ? l : bad} look={told || made ? "good" : bad ? "bad" : phase === "slip" ? "wait" : "ask"} late={false} box={box} />
            </p>
            {phase === "slip" ? <Turns t={turnedLink(l)} me={l.last} says={whyLink(l)} /> : (
              <ol className="fw-steps" aria-label={`${Math.min(k, end)} / ${end}`}>
                {links.map((x, i) => (
                  <li key={i} className={i < k + +made ? "done" : i === k ? "now" : ""}>
                    <span lang="ja" style={{ fontSize: `min(18px, ${(76 / end / (plain(x.join ?? "").length + x.add.length + 2.1)).toFixed(2)}vw)` }}>{plain(x.join ?? "")}<i>＋</i>{x.add}</span>{i < k + +made && <Tick />}
                  </li>
                ))}
              </ol>
            )}
            {told && quick && <span className="fw-seal" lang="ja">瞬</span>}
          </>
        )}
      </div>
      {phase === "fly" && <Overs flight={flight} said={links.map((x) => x.hit || x.tail[0])} />}
      {phase === "slip" && <Finger key={k} flight={flight} at={l.key} after={bad ? 3 : 0.7} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}

// Over each window what it said, as the light comes by.
function Overs({ flight, said }: { flight: Flight; said: string[] }) {
  const els = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    const look = () => {
      const at = flight.overs;
      els.current.forEach((el, i) => {
        const o = at[i];
        if (!el) return;
        el.style.opacity = o ? o.a.toFixed(2) : "0";
        if (o) el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translate(-50%, -50%) scale(${(1 + 0.7 * Math.exp(-7 * o.age) * Math.cos(16 * o.age)).toFixed(3)})`;
      });
      raf = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, [flight]);
  return <div className="fw-overs" lang="ja" aria-hidden>{said.map((x, i) => <span key={i} ref={(el) => void (els.current[i] = el)}>{x}</span>)}</div>;
}
