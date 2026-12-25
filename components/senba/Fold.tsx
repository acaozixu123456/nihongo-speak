"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { flickFor, flickOf, foldsOf, turnedLink, whyLink, type Flick, type Fold as Folded, type Link } from "@/lib/verbs-chain";
import { cellKey, cellLevel, isOther, type Pane } from "@/lib/verbs-model";
import { countCell, readFolded, sayText, warmSay, writeFolded, type Chain, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import type { Flight } from "@/lib/world/flight";
import { Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import { Grow } from "./Climb";
import { FingerSign } from "./Finger";
import { Turns } from "./bits";

// 一指成词: all that is to be seen is a sheet of paper. On the card stand a verb and what is to be said with it; at the foot of
// the page lies a sheet of origami with か in its middle and き く け こ on its four corners, as on the keys of a Japanese
// phone, and beside it a scrap torn off with the last kana on it, struck out. A flick towards a corner folds the whole world
// over that way, a tap folds it up; and a flick to the scrap tears it in two and the る of 食べる off with it. Under it lies
// another country. The kana hops from under the finger into
// the word, and what was the picture flies along as a crane. So 行く becomes 行きたくなかった with one finger.
const TITLE = 1.1;
const QUICK = 1250; // for each step
const FAR = 18; // so many points from where it came down it is a flick and not a tap
const SLANT = 0.31; // and so near to the diagonal it goes to the scrap at the lower right
const SURE = 1500; // the corners of whoever knows them by heart stay blank for so long
const TO: Record<Flick, [number, number]> = { tap: [0, 0], left: [-1, 0], up: [0, -1], right: [1, 0], down: [0, 1], cut: [0.8, 0.8] };
type Phase = "title" | "ask" | "slip" | "made" | "told" | "out";

export const foldsIn = (deck: Chain[]) => deck.reduce((n, c) => n + c.links.length, 0);
export default function Fold({ deck, shop, flight, hand, onDone }: { deck: Chain[]; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>("title");
  const [at, setAt] = useState<[number, number]>([0, 0]); // the word, and the step of it
  const [bad, setBad] = useState<{ way: Flick; put: Folded } | null>(null);
  const [aim, setAim] = useState<Flick | null>(null);
  const [quick, setQuick] = useState(false);
  const [touch, setTouch] = useState(false);
  const [hop, setHop] = useState<{ id: number; kana: string; cut: boolean; from: [number, number]; to: [number, number] } | null>(null);
  const [times] = useState(() => readFolded().n);
  const fresh = times < 1;
  const now = useRef({ phase, at });
  now.current = { phase, at };
  const sheet = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const word = useRef({ took: 0, slips: 0, here: false }); // here: slipped at this step
  const alive = useRef(true);
  const due = useRef(0);
  const cb = useRef(onDone);
  cb.current = onDone;
  const { v, links } = deck[at[0]], end = links.length, l: Link = links[at[1]], goal = links[end - 1], folds = foldsOf(l), good = flickOf(l);

  const to = (p: Phase, next = now.current.at) => {
    now.current = { phase: p, at: next };
    setPhase(p);
    setAt(next);
    if (p === "ask" && next !== at) (word.current.here = false), setBad(null), setHop(null);
    if (p === "ask") (from.current = performance.now()), flight.resume();
  };
  // By the world's own clock; whatever comes after calls it off.
  const then = (secs: number, f: () => void) => {
    const me = ++due.current;
    flight.then(secs, () => alive.current && due.current === me && f());
  };
  // As soon as what lies under the sheet is there.
  const when = (f: () => boolean) => {
    const me = ++due.current, look = () => {
      if (!alive.current || due.current !== me || f()) return;
      requestAnimationFrame(look);
    };
    look();
  };
  useEffect(() => {
    alive.current = true;
    flight.bind(foldsIn(deck), readFolded().n);
    then(TITLE, () => to("ask"));
    void warmSay(deck.flatMap((c) => c.links.map((x) => x.ja)));
    return () => {
      alive.current = false;
      hand.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current;
    if (!el || phase === "out") return flight.hung(null);
    flight.hung(el);
    flight.sheet = flight.hangs;
  });

  const keep = (ms: number | null) => l.cell && shop.update((p) => countCell(p, l.cell!.form, l.cell!.fam, ms));
  const onward = () => {
    due.current++;
    const [w, k] = now.current.at;
    if (k + 1 < deck[w].links.length) return to("ask", [w, k + 1]);
    if (w + 1 < deck.length) {
      word.current = { took: 0, slips: 0, here: false };
      return to("ask", [w + 1, 0]);
    }
    to("out");
    writeFolded({ n: readFolded().n + 1, last: [...readFolded().last.filter((x) => !deck.some((c) => c.way === x)), ...deck.map((c) => c.way)] });
    when(() => {
      const secs = flight.packUp();
      if (secs) then(secs + 0.35, () => cb.current());
      return !!secs;
    });
  };
  // From under the finger into the box; or out of the box and away.
  const hops = (way: Flick, kana: string) => {
    const all = pad.current?.parentElement?.getBoundingClientRect(), p = pad.current?.getBoundingClientRect(), b = box.current?.getBoundingClientRect();
    if (!all || !p || !b) return;
    const mid: [number, number] = [b.left + b.width / 2 - all.left, b.top + b.height / 2 - all.top];
    setHop((h) => ({ id: (h?.id ?? 0) + 1, kana: way === "cut" ? l.last : kana, cut: way === "cut", from: way === "cut" ? mid : [p.left - all.left + p.width * (0.5 + 0.31 * TO[way][0]), p.top - all.top + p.width * (0.5 + 0.31 * TO[way][1])], to: mid }));
  };
  // Where the scrap lies that stands for taking the last kana away: there the sheet is torn.
  const scrap = () => {
    const all = pad.current?.parentElement?.getBoundingClientRect(), p = pad.current?.getBoundingClientRect();
    return all && p ? p.left - all.left + p.width * (0.5 + 0.31 * TO.cut[0]) : undefined;
  };
  function slip(way: Flick | null) {
    const put = way && folds[way];
    if (put) (hops(way, put.kana), flight.flip(way, "no", true, scrap()), setBad({ way, put }));
    if (now.current.phase === "ask") {
      word.current.here = true;
      word.current.slips++;
      verdict("wrong", true);
      keep(null);
    }
    buzz(2);
    setAim(null);
    to("slip");
  }
  function go(way: Flick) {
    const put = folds[way];
    setAim(null);
    if (!put) return void flight.flip(way, "back");
    if (put.ja !== l.ja) return slip(way);
    const w = word.current, ms = Math.max(200, performance.now() - from.current), last = at[1] + 1 === end;
    hops(way, put.kana);
    const secs = flight.flip(way, "over", !w.here, scrap());
    if (!w.here) {
      w.took += ms;
      keep(ms);
    }
    buzz();
    setBad(null);
    flight.pluck(at[1] * 2 + 1 + (at[0] % 2) * 2);
    to("made");
    // Heard only when one waits for it: half a word is worse than none.
    if (!last) return then(secs, () => (onward(), flight.then(0.3, () => alive.current && now.current.phase === "ask" && performance.now() - from.current > 200 && void sayText(l.src))));
    const fast = !w.slips && w.took < QUICK * end;
    setQuick(fast);
    then(secs * 0.72, () => {
      verdict("right", true);
      flight.cheer();
      void sayText(goal.src);
      to("told");
      then(at[0] + 1 === deck.length ? 1.9 : 1.6, onward);
    });
  }
  const latest = useRef<(way: Flick) => void>(() => {});
  const answer = (way: Flick) => {
    const p = now.current.phase;
    // The next step is not on the sheet yet: it is that one that is meant.
    if (now.current.at !== at) return void requestAnimationFrame(() => alive.current && latest.current(way));
    if (p === "ask" || p === "slip") when(() => flight.turnable && (go(way), true));
  };

  latest.current = answer;

  // ---- The finger ----
  type Held = { id: number; x: number; y: number; dx: number; dy: number; on: Flick | null; got: boolean; raf: number };
  const held = useRef<Held | null>(null);
  const wayOf = (dx: number, dy: number, on: Flick | null): Flick => (on === "cut" && Math.hypot(dx, dy) < 46 ? "cut" : Math.hypot(dx, dy) < FAR ? "tap" : dx > 0 && dy > 0 && Math.abs(Math.atan2(dy, dx) - Math.PI / 4) < SLANT ? "cut" : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
  // Which corner of the pad a place on the page is on.
  const cornerAt = (x: number, y: number): Flick | null => {
    const r = pad.current!.getBoundingClientRect(), dx = (x - r.left - r.width / 2) / r.width, dy = (y - r.top - r.height / 2) / r.width, a = Math.abs(dx), b = Math.abs(dy);
    if (dx > 0.2 && dy > 0.2 && dx < 0.52 && dy < 0.52) return "cut";
    if (Math.max(a, b) > 0.5 || Math.min(a, b) > 0.2) return null;
    return Math.max(a, b) < 0.19 ? "tap" : a > b ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
  };
  const down = (e: React.PointerEvent) => {
    void flight.sound();
    if (held.current) return;
    // Whoever is faster than the paper goes on at once.
    if (now.current.phase === "made" && at[1] + 1 < end) onward();
    else if (now.current.phase === "told") return onward();
    const p = now.current.phase;
    if (p !== "ask" && p !== "slip") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    due.current++;
    const h: Held = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, on: cornerAt(e.clientX, e.clientY), got: false, raf: 0 };
    held.current = h;
    setTouch(true);
    // The middle lights up only when the finger stays there: most of the time it is on its way to a corner.
    setAim(h.on === "tap" ? null : h.on);
    const since = performance.now();
    const look = () => {
      if (held.current !== h) return;
      h.got ||= flight.grab();
      const way = wayOf(h.dx, h.dy, h.on);
      if (way === "tap" && h.on === "tap" && performance.now() - since > 160) setAim("tap");
      if (h.got) (flight.pinch(way === "cut", scrap()), way !== "cut" && flight.tug(h.dx, h.dy));
      h.raf = requestAnimationFrame(look);
    };
    look();
  };
  const move = (e: React.PointerEvent) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    h.dx = e.clientX - h.x;
    h.dy = e.clientY - h.y;
    const way = wayOf(h.dx, h.dy, h.on);
    if (way !== "tap") setAim(way);
    else if (h.on !== "tap") setAim(h.on);
  };
  const up = (e: React.PointerEvent, off = false) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    setTouch(false);
    cancelAnimationFrame(h.raf);
    const moved = wayOf(e.clientX - h.x, e.clientY - h.y, h.on), way = moved === "tap" ? h.on : moved;
    if (off || !way) {
      setAim(null);
      return void (h.got && flight.flip("tap", "back"));
    }
    if (h.got) go(way);
    else answer(way);
  };
  const press = (k: Pane | null) => {
    if (now.current.phase === "told") return onward();
    const way = k && !isOther(k) ? flickFor(links[now.current.at[1]], k) : null;
    if (way) answer(way);
  };
  useEffect(() => {
    hand.current = press;
    const KEY: Record<string, Flick> = { ArrowLeft: "left", ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", " ": "tap", Enter: "tap", Backspace: "cut", Delete: "cut", x: "cut" };
    const on = (e: KeyboardEvent) => {
      const way = KEY[e.key];
      if (!way || e.repeat || (e.target as HTMLElement).closest?.("button")) return;
      e.preventDefault();
      if (now.current.phase === "told") return onward();
      answer(way);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  });

  const long = Math.max(...links.map((x) => Math.max([...plain(x.base)].length + 1.9 + x.add.length, [...x.ja].length + 0.6)));
  const told = phase === "told", made = phase === "made", asks = phase === "ask" || phase === "slip";
  const shown = phase === "slip" || (fresh && at[0] === 0 && phase === "ask");
  // Who has it at once needs no kana on the corners any more: they come when the finger is down, or when one waits.
  const sure = phase === "ask" && (l.cell ? times > 1 && cellLevel(shop.p.c[cellKey(l.cell.form, l.cell.fam)]) === 3 : times > 3);
  return (
    <>
      <div className="fw-flick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => up(e, true)} />
      <div ref={sheet} className={`fw-card volley climb breath fold ${phase}`} aria-live="polite">
        {phase === "title" ? <h2 className="fw-shout">一指成词</h2> : phase === "out" ? null : (
          <>
            <p className="fw-mean" lang="zh-Hans"><b>{goal.zh}</b>{told && <em><Tick /></em>}</p>
            <p className="kg-ja fw-grow" lang="ja" key={v.id} style={{ "--fs": `min(${Math.min(33, 332 / long).toFixed(1)}px, ${(79 / long).toFixed(2)}vw)` } as React.CSSProperties}>
              <Grow l={l} s={told ? goal : made ? l : bad ? bad.put : null} look={told || made ? "good" : bad ? "bad" : "ask"} late={!!hop && !hop.cut} box={box} was={asks && !bad && at[1] ? links[at[1] - 1].base.length : 0} />
            </p>
            {phase === "slip" ? <Turns t={turnedLink(l)} me={l.last} says={whyLink(l)} /> : (
              <ol className="fw-steps" aria-label={`${at[1]} / ${end}`}>
                {links.map((x, i) => (
                  <li key={i} className={i < at[1] + +(made || told) ? "done" : i === at[1] ? "now" : ""}>
                    <span lang="ja" style={{ fontSize: `min(18px, ${(76 / end / ((x.join ? plain(x.join).length : 0) + x.add.length + 2.1)).toFixed(2)}vw)` }}>{x.join && plain(x.join)}<i>＋</i>{x.add}</span>{i < at[1] + +(made || told) && <Tick />}
                  </li>
                ))}
              </ol>
            )}
            {told && quick && <span className="fw-seal" lang="ja">瞬</span>}
          </>
        )}
      </div>
      <div ref={pad} className={`fw-pad ${phase}${touch ? " touch" : ""}${sure ? " sure" : ""}`} style={{ "--sure": `${SURE}ms` } as React.CSSProperties} lang="ja" aria-hidden>
        {phase !== "title" && phase !== "out" && <Pad key={String(at)} folds={folds} aim={aim} last={l.last} good={phase === "slip" ? good : null} bad={phase === "slip" && bad ? bad.way : null} />}
        {shown && !aim && <span key={`${at}${phase}`} className={`fw-flicks ${good}`} style={{ "--dx": TO[good][0], "--dy": TO[good][1], animationDelay: phase === "slip" ? "0.7s" : at[1] ? "1.6s" : "0.5s" } as React.CSSProperties}><i /><b><FingerSign /></b></span>}
      </div>
      {hop && <b key={hop.id} className={`fw-hop${hop.cut ? " cut" : ""}`} lang="ja" aria-hidden style={{ left: hop.from[0], top: hop.from[1], "--x": `${hop.to[0] - hop.from[0]}px`, "--y": `${hop.to[1] - hop.from[1]}px` } as React.CSSProperties}>{hop.kana}</b>}
      <div className="fw-low">{asks && phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}</div>
    </>
  );
}

// The sheet that is to be folded: a middle, and a corner to each side; and at the lower right the scrap that takes a kana away.
const CORNERS: { way: Flick; d: string; at: [number, number] }[] = [
  { way: "up", d: "M-45-45L-34-97 0-119 34-97 45-45z", at: [0, -76] },
  { way: "left", d: "M-45-45L-97-34-119 0-97 34-45 45z", at: [-77, 0] },
  { way: "right", d: "M45-45L97-34 119 0 97 34 45 45z", at: [77, 0] },
  { way: "down", d: "M-45 45L-34 97 0 119 34 97 45 45z", at: [0, 77] },
];
// Each corner stands up a little from its crease, so each has another light: from the crease to the tip.
const LIT: [string, string, string, number, number, number, number][] = [["fw-pu", "#f3e8cd", "#fffef8", 0, 1, 0, 0], ["fw-pl", "#efe2c4", "#fdf7e8", 1, 0, 0, 0], ["fw-pr", "#e2d2ab", "#f5ebd3", 0, 0, 1, 0], ["fw-pd", "#d9c79c", "#efe2c5", 0, 0, 0, 1]];
// Torn at the edge that looks to the sheet, so the white inside of the paper shows there.
const TORN = [
  "M59 72L64 67 70 69 77 61 83 63 91 56 98 57 105 52 113 53 127 57 129 88 126 120 98 126 68 123 62 116 63 107 57 99 60 90 56 82z",
  "M66 78L71 74 77 75 83 68 90 69 97 62 104 63 112 58 126 59 128 88 125 119 98 124 71 121 68 113 69 105 64 98 67 90z",
];
function Pad({ folds, last, aim, good, bad }: { folds: Partial<Record<Flick, Folded>>; last: string; aim: Flick | null; good: Flick | null; bad: Flick | null }) {
  const look = (w: Flick) => `${w}${aim === w ? " aim" : ""}${good === w ? " good" : ""}${bad === w ? " bad" : ""}`;
  const kana = (w: Flick, [x, y]: [number, number]) => {
    const t = folds[w]?.kana;
    return t && <text x={x} y={y} className={t.length > 1 ? "two" : ""}>{t}</text>;
  };
  return (
    <svg viewBox="-125 -125 250 250">
      <defs>{LIT.map(([id, a, b, x1, y1, x2, y2]) => <linearGradient key={id} id={id} x1={x1} y1={y1} x2={x2} y2={y2}><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>)}</defs>
      {CORNERS.map(({ way, d, at }) => folds[way] && <g key={way} className={look(way)}><path d={d} />{kana(way, at)}</g>)}
      <g className={look("cut")}>
        <path className="torn" d={TORN[0]} /><path d={TORN[1]} />
        <text x={94} y={92}>{last}</text><path className="mark" d="M73 114L115 70" />
      </g>
      <g className={look("tap")}><path d="M-45-45H45V45H-45z" /><path className="crease" d="M-45-45L45 45M45-45L-45 45" />{kana("tap", [0, 1])}</g>
    </svg>
  );
}
