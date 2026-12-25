"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { columnFor, putIn, turnedLink, whyLink, type Link } from "@/lib/verbs-chain";
import { isOther, type Key, type Pane } from "@/lib/verbs-model";
import { breathed, countCell, warmSay, type Chain, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import { Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import { Grow } from "./Climb";
import Finger from "./Finger";
import { Tiles, Turns } from "./bits";
import { kanaOf, useTell } from "./tell";

// 一气呵成: on the sheet a verb and what is to be said with it, 行く and 当时不想去, and under it the three pieces that it takes;
// and under each of them its tower: き in the first, く in the second, かっ in the third, a tap each, without a stop. A thread
// of light goes through them, and then the crane flies along it in one breath, and window by window the word is said:
// 行きたくなかった. Where it comes out the next three are coming up already. Three words.
const TITLE = 1500;
const QUICK = 1500; // for each window
const ROWS: Key[] = ["a", "i", "u", "e", "o"]; // the windows of a tower from the top down
type Phase = "title" | "ask" | "made" | "slip" | "told";
// What each window of a tower says, and which window says what is right.
const says = (l: Link) => Object.fromEntries(columnFor(l).map((c, i) => [ROWS[i], c.says])) as Partial<Record<Pane, string>>;
const rowOf = (l: Link): Key => ROWS[columnFor(l).findIndex((c) => c.key === l.key)];

export default function Breath({ deck, shop, flight, hand, onDone }: { deck: Chain[]; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const [n, setN] = useState(0);
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    flight.lake(true);
    flight.trio(deck.map((c) => c.links.map(says)), "breath");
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
  const [bad, setBad] = useState<{ hit: string; tail: string } | null>(null);
  const [quick, setQuick] = useState(false);
  const [hits, setHits] = useState<number[]>([]);
  const now = useRef(phase);
  const soon = useRef<Pane | null>(null); // a window touched in the moment before the sheet asks for it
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
  const { tell, still } = useTell(chain, flight);
  const l: Link = links[Math.min(k, end - 1)];
  const to = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  useEffect(() => {
    const t = timers.current;
    gone.current = false;
    if (!n) t.push(setTimeout(() => to("ask"), TITLE));
    return () => {
      t.forEach(clearTimeout);
      gone.current = true;
      still();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current;
    flight.hung(el);
    if (el && phase !== "told") flight.sheet = flight.hangs;
  });
  // What was just made is there until the next tower is lit.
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
  function slip(w: Pane | null) {
    here.current = true;
    slips.current++;
    if (w) setBad(putIn(l, columnFor(l)[ROWS.indexOf(w as Key)].key));
    flight.snag(w, rowOf(l), true);
    verdict("wrong", true);
    buzz(2);
    keep(null);
    to("slip");
  }
  function press(w: Pane | null) {
    if (now.current === "told") return;
    if (w && now.current === "made") return void (soon.current = w);
    const i = ROWS.indexOf(w as Key);
    if (!w || isOther(w) || i < 0 || (now.current !== "ask" && now.current !== "slip") || !flight.legible) return;
    void flight.sound();
    if (putIn(l, columnFor(l)[i].key).ja !== l.ja) return now.current === "slip" ? flight.snag(w, rowOf(l), false) : slip(w);
    const ms = Number.isFinite(from.current) ? Math.max(200, performance.now() - from.current) : 200;
    if (!here.current) {
      took.current += ms;
      keep(ms);
    }
    here.current = false;
    setBad(null);
    flight.string(w, k);
    buzz();
    if (k + 1 < end) return to("made");
    // All of it: off, through the three of them.
    const clean = !slips.current, fast = clean && took.current < QUICK * end, last = n + 1 === of;
    verdict("right", true);
    breathed(chain, clean);
    const at = flight.breathe({ grade: fast ? "fast" : clean ? "fine" : "ok", fixed: !clean, secs: 3 }, last), through = at[at.length - 1];
    setHits(at);
    setQuick(fast);
    setK(end);
    to("told");
    flight.then(0.1, () => gone.current || void tell(end));
    // The next word is there while the glass is still on its way to it.
    flight.then(through + (last ? 1.9 : 0.42), () => gone.current || cb.current());
  }
  useEffect(() => {
    hand.current = press;
  });

  const long = Math.max(...links.map((x) => Math.max([...plain(x.base)].length + 1.9 + x.add.length, [...x.ja].length + 0.6)));
  const told = phase === "told", made = phase === "made";
  // The word in the pieces it was made of: each is said as its window bursts.
  const pieces = useMemo(() => {
    const all = kanaOf(chain, end), out: string[] = [];
    for (const { ch, part } of all) if (part) out[part - 1] = (out[part - 1] ?? "") + ch;
    return out.filter(Boolean);
  }, [chain, end]);
  return (
    <>
      <div ref={sheet} className={`fw-card volley climb breath ${phase}`} aria-live="polite">
        {phase === "title" ? <h2 className="fw-shout">一气呵成</h2> : (
          <>
            <p className="fw-mean" lang="zh-Hans"><b>{goal.zh}</b>{told && <em><Tick /></em>}</p>
            <p className="kg-ja fw-grow" lang="ja" style={{ "--fs": `min(${Math.min(33, 332 / long).toFixed(1)}px, ${(79 / long).toFixed(2)}vw)` } as React.CSSProperties}>
              {told ? (
                <span className="fw-verb good">
                  <Tiles src={links[0].base} />
                  {pieces.map((p, i) => <b key={i} className="fw-beat" style={{ "--at": `${(hits[Math.min(i, hits.length - 1)] ?? 0).toFixed(2)}s` } as React.CSSProperties}>{p}</b>)}
                </span>
              ) : <Grow l={l} s={made ? l : bad} look={made ? "good" : bad ? "bad" : phase === "slip" ? "wait" : "ask"} late={false} box={box} />}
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
      {phase === "slip" && <Finger key={k} flight={flight} at={rowOf(l)} after={bad ? 3 : 0.7} />}
      <div className="fw-low">{phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}
