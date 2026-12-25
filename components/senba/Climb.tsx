"use client";

import { useEffect, useRef, useState } from "react";
import { plain } from "@/lib/kintsugi-model";
import { askedAs, cutsBack, cutsOf, endsOf, putIn, towersOf, whyLink, zhOf, type Link } from "@/lib/verbs-chain";
import { BLACK, isOther, type Key, type Pane } from "@/lib/verbs-model";
import { countCell, cutOnce, grewUp, learnt, readTaught, sayText, warmSay, type Chain, type Verbs as Shop } from "@/lib/client/verbs";
import { buzz, verdict } from "@/lib/client/fx";
import { progress as soundAt } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import type { Kana } from "@/lib/world/kites";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import type { Hand } from "./Ask";
import Finger, { CutHand } from "./Finger";
import { Tiles, Why } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// 登天: a word that grows. 書く, 書かない, 書かなければ, 書かなければならない: each time its last kana has to move for the next
// piece, and each piece is a level higher: on the river, on a mountain that comes up out of it, on the clouds. It flies
// over the crane on kites, a paper to each piece. At the top all of it is said, with what it has come to mean. Then 剪线: the
// kites turn over, and all look alike; the sheet tells what it is to mean, 不去, and a finger across the string cuts off what
// is too much: 行かな｜ければなりません. Its last kana is open then, and is put in from three. What stays is said, it is cut
// once more, and with that it goes down, head first, to the river.
const TITLE = 1900;
type Phase = "title" | "ask" | "slip" | "right" | "over";
type Put = { hit: string; tail: string };
// The word after so many steps, each kana with the piece it came with. next: with the word that comes in by itself before
// the next of them (書かなければ なる).
const kanaOf = (c: Chain, k: number, next = false): Kana[] => {
  let w: Kana[] = [], part = 0;
  const put = (s: string) => ((w = [...w, ...[...s].map((ch) => ({ ch, part }))]), part++);
  put(plain(c.v.src));
  for (const l of c.links.slice(0, k)) {
    if (l.join) put(l.join);
    w = w.slice(0, [...plain(l.base)].length);
    put(l.hit + l.tail);
  }
  if (next && c.links[k]?.join) put(c.links[k].join!);
  return w;
};
export default function Climb({ chain, shop, flight, hand, onDone }: { chain: Chain; shop: Shop; flight: Flight; hand: Hand; onDone: () => void }) {
  const { v, links } = chain, of = links.length;
  const [k, setK] = useState(0);
  const [phase, setPhase] = useState<Phase>("title");
  const [made, setMade] = useState<Put | null>(null); // what was put in, right or wrong
  const [at, setAt] = useState<Key | null>(null); // the wrong window
  const [good, setGood] = useState<boolean[]>([]);
  const [fly, setFly] = useState<{ n: number; kana: string; tone: "ok" | "bad"; from: [number, number]; to: [number, number] } | null>(null);
  const now = useRef<Phase>("title");
  // Up there. goal: how many steps the word has that is asked for; have: that is on the kites.
  const [goal, setGoal] = useState(of);
  const have = useRef(of);
  const [snip, setSnip] = useState<"come" | "told" | "ask" | "end" | "good" | "down">("come"); // end: its last kana is wanted
  const [ends, setEnds] = useState<string[]>([]);
  const [off, setOff] = useState(""); // of these, what was tried in vain
  const [quick, setQuick] = useState(false);
  const [shown, setShown] = useState(false); // where to cut
  const [no, setNo] = useState(0); // cut in the wrong place, so often
  const snipNow = useRef<typeof snip>("come");
  const cutDone = useRef<(() => void) | null>(null);
  const stroke = useRef<{ id: number; from: [number, number]; at: [number, number]; on: [number, number, number] | null; used: boolean } | null>(null);
  const from = useRef(0); // since when it can be answered; at the end, since when it is over
  const missed = useRef(false);
  const [small, setSmall] = useState(() => readTaught().small); // until a window of the small tower was the answer once, a hand comes if nothing else does
  const helped = useRef(false);
  const box = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const l = links[k];
  const to = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };
  const pose = (i: number) => flight.ask(towersOf(links[i]).labels, { keys: towersOf(links[i]).keys, id: `climb${i}`, level: i });

  useEffect(() => {
    flight.climb(of);
    void warmSay([...links.map((x) => x.ja), plain(v.src)]);
    const t = timers.current;
    // Its towers come up while the name of it is read.
    later(350, () => pose(0));
    later(TITLE, () => to("ask"));
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    flight.hangs = el.offsetTop + el.offsetHeight;
    // The sheet stays as large as it is, so the towers know from the start what they have to keep clear of.
    if (phase !== "right" && phase !== "over") flight.sheet = flight.hangs;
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
  // The kites hop one after the other as their kana are said.
  const sung = useRef(0);
  // steps: how many the word has that is said.
  async function tell(steps: number) {
    const me = ++sung.current, n = kanaOf(chain, steps).length;
    let raf = 0;
    const look = () => {
      const a = soundAt();
      if (sung.current !== me) return;
      flight.sing(a.at > 0 && a.of ? ((a.at - 0.12) / Math.max(0.3, a.of - 0.4)) * n - 0.5 : -9);
      raf = requestAnimationFrame(look);
    };
    look();
    await Promise.race([sayText(steps ? links[steps - 1].src : v.src), wait(3500)]);
    cancelAnimationFrame(raf);
    if (sung.current === me) flight.sing(-9);
  }
  // What was right stays there until the next windows can be read: nothing is asked that can't be answered yet.
  useEffect(() => {
    if (phase !== "right" || k === of - 1) return;
    let raf = 0;
    const t0 = performance.now(), look = () => {
      const t = performance.now() - t0;
      if (!(flight.posed === `climb${k + 1}` && flight.legible && t > 700) && t < 6000) return void (raf = requestAnimationFrame(look));
      missed.current = helped.current = false;
      setAt(null);
      setMade(null);
      setK(k + 1);
      to("ask");
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, [phase, k, of, flight]);
  // All of it once more. Then it is cut back, said each time as it hangs there; and down.
  const cutting = (x: typeof snip) => {
    snipNow.current = x;
    setSnip(x);
    from.current = performance.now();
  };
  useEffect(() => {
    if (phase !== "over") return;
    let gone = false;
    from.current = performance.now();
    void (async () => {
      const least = wait(2500);
      flight.linger(true);
      await wait(650);
      if (gone) return;
      void wait(600).then(() => !gone && snipNow.current === "come" && cutting("told"));
      await tell(of);
      await least;
      if (gone) return;
      let said = Promise.resolve();
      flight.alike(true);
      for (const n of cutsBack(of)) {
        const first = !readTaught().cut;
        setGoal(n);
        setShown(false);
        setNo(0);
        setOff("");
        flight.linger(true, true);
        cutting("ask");
        const help = setTimeout(show, first ? 900 : 8000);
        await new Promise<void>((r) => (cutDone.current = r));
        clearTimeout(help);
        if (gone) return;
        cutting("good");
        have.current = n;
        // The voice goes on while the next is asked already.
        said = tell(n);
        await wait(850);
        if (gone) return;
      }
      await said;
      if (gone) return;
      flight.alike(false);
      await wait(620);
      if (!gone) dive();
    })();
    // Through the clouds the page goes on: what comes next is asked on the way down.
    const t = setInterval(() => {
      const idle = performance.now() - from.current;
      if (idle > 45000 && snipNow.current !== "down") dive();
      if (flight.climbing && !flight.landing && idle < 60000) return;
      clearInterval(t);
      cb.current();
    }, 60);
    return () => {
      gone = true;
      sung.current++;
      flight.sing(-9);
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  // Where it is to be cut: a line across the string, and the hand.
  function show() {
    if (snipNow.current !== "ask") return;
    setShown(true);
  }
  const place = goal < of ? cutsOf(links[goal]) : null;
  useEffect(() => {
    flight.notch(shown && place && snip === "ask" ? place[1] : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, shown, goal, snip]);
  // q: where the finger crossed the string.
  function slash(q: number) {
    if (snipNow.current !== "ask" || !place) return;
    const [lo, hi] = place, n = kanaOf(chain, have.current).length, took = performance.now() - from.current;
    from.current = performance.now();
    if (q < lo - 0.8 || q > hi + 0.8) {
      flight.press(null);
      flight.strain(Math.min(n - 1, Math.max(1, Math.round(q))));
      verdict("wrong", true);
      buzz(2);
      setNo((x) => x + 1);
      later(1100, show);
      return;
    }
    const word = kanaOf(chain, goal), open = endsOf(links[goal], v), fast = took < 1500 && !no && !shown;
    if (open) word[word.length - 1] = { ...word[word.length - 1], ch: "？" };
    flight.linger(true);
    flight.snip(Math.min(hi, Math.max(lo, Math.round(q))), word, fast, !goal);
    setQuick(fast);
    buzz();
    cutOnce();
    if (open) {
      setEnds(open);
      return cutting("end");
    }
    verdict("right", true);
    cutDone.current?.();
  }
  // Its last kana, off one of the three papers.
  function end(c: string, el: HTMLElement) {
    if (snipNow.current !== "end") return;
    from.current = performance.now();
    if (c !== links[goal].last) {
      verdict("wrong", true);
      buzz(2);
      setQuick(false);
      return setOff((x) => x + c);
    }
    const word = kanaOf(chain, goal), r = el.getBoundingClientRect();
    setFly((f) => ({ n: (f?.n ?? 0) + 1, kana: c, tone: "ok", from: [r.x + r.width / 2, r.y + r.height / 2], to: flight.seatAt(word.length - 1) }));
    verdict("right", true);
    buzz();
    snipNow.current = "good";
    later(300, () => {
      flight.fill(word);
      cutDone.current?.();
    });
  }
  // The string gives way under the finger first, and snaps when it is pushed further.
  const SNAP = 13;
  const cutter = {
    onPointerDown: (e: React.PointerEvent) => {
      const at: [number, number] = [e.clientX, e.clientY];
      stroke.current = { id: e.pointerId, from: at, at, on: null, used: false };
      flight.blade(...at);
      void flight.sound();
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = stroke.current;
      if (!s || s.id !== e.pointerId) return;
      const at: [number, number] = [e.clientX, e.clientY];
      flight.blade(...at);
      if (!s.used && !s.on && snipNow.current === "ask") {
        const q = flight.slit(s.at, at);
        if (q !== null) s.on = [q, at[0], flight.gapAt(Math.max(1, Math.round(q)))[1]];
      }
      s.at = at;
      if (s.used || !s.on) return;
      const [q, x, y] = s.on, dx = at[0] - x, dy = at[1] - y;
      if (Math.hypot(dx * 0.4, dy) < SNAP) return flight.press(q, dx * 0.4, dy);
      s.used = true;
      slash(q);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = stroke.current;
      stroke.current = null;
      if (!s || s.used || s.id !== e.pointerId) return;
      const q = s.on ? s.on[0] : Math.hypot(e.clientX - s.from[0], e.clientY - s.from[1]) > 9 ? null : flight.slit(s.from, s.from);
      if (q !== null) slash(q);
    },
    onPointerCancel: () => {
      stroke.current = null;
      flight.press(null);
    },
  };

  function send(at: Pane, hit: string, tone: "ok" | "bad") {
    const r = box.current?.getBoundingClientRect(), d = flight.spot(at);
    if (r && hit) setFly((f) => ({ n: (f?.n ?? 0) + 1, kana: hit, tone, from: [d.x, d.y], to: [r.x + r.width / 2, r.y + r.height / 2] }));
  }
  const keep = (took: number | null) => l.cell && shop.update((p) => countCell(p, l.cell!.form, l.cell!.fam, took));
  function slip(w: Key | null) {
    missed.current = true;
    to("slip");
    setAt(w);
    setMade(w ? putIn(l, w) : null);
    if (w && flight.hanging) flight.wrong(w, [l.key]);
    else {
      flight.wrong(null, [l.key]);
      if (w) flight.again(w);
    }
    verdict("wrong", true);
    buzz(2);
    keep(null);
  }
  function dive() {
    flight.dive();
    cutting("down");
  }
  function press(w: Pane | null) {
    if (now.current === "over") return;
    if (!w || isOther(w) || (now.current !== "ask" && now.current !== "slip")) return;
    void flight.sound();
    const got = putIn(l, w);
    if (got.ja !== l.ja) {
      if (now.current === "slip") return flight.again(w);
      send(w, got.hit, "bad");
      return slip(w);
    }
    send(w, l.hit, "ok");
    const fixed = missed.current, took = performance.now() - from.current, last = k === of - 1, all = [...good, !fixed];
    flight.tow(kanaOf(chain, k + 1), [...plain(l.base)].length);
    const t = flight.right(w, { grade: fixed ? "ok" : took < 1500 ? "fast" : took < 3200 ? "fine" : "ok", fixed, secs: 2 }) * 1000;
    buzz();
    if (!fixed) {
      verdict("right", true);
      if (!helped.current) keep(Math.max(200, took));
    }
    setSmall(learnt(w).small);
    to("right");
    setMade(l);
    setGood(all);
    if (last) {
      grewUp(chain, all.every(Boolean));
      return void later(t + 560, () => to("over"));
    }
    void tell(k + 1);
    // Out in the open the next stand ahead already; but first the word that comes in by itself joins the others.
    const join = links[k + 1].join;
    if (join) later(t + 1050, () => flight.retow(kanaOf(chain, k + 1, true)));
    later(t + (join ? 1000 : 260), () => pose(k + 1));
  }
  useEffect(() => {
    hand.current = press;
    return () => {
      hand.current = null;
    };
  });

  const clean = good.length === of && good.every(Boolean), done = phase === "right";
  // As large as all of it has room, before and after.
  const long = Math.max([...plain(l.base)].length + 1.9 + askedAs(l).length, [...l.ja].length + 0.6);
  return (
    <>
      {phase === "over" ? (
        <>
          <h2 className="fw-shout fw-heaven">{clean ? "一气登天" : "登天"}</h2>
          <div className="fw-cutter" {...cutter} />
          <div ref={sheet} key="cut" className={`fw-card volley climb cut ${snip}`} aria-live="polite">
            <p key={`${goal}${snip === "come" || snip === "told"}${no}`} className={`fw-mean${no ? " no" : ""}`} lang="zh-Hans">
              {(snip === "ask" || snip === "end") && <small><Scissors />剪成</small>}
              <b>{goal ? links[goal - 1].zh : zhOf(v)}</b>
              {(snip === "good" || snip === "down") && <em><Tick /></em>}
            </p>
            {snip === "good" && quick && <span className="fw-seal" lang="ja">瞬</span>}
          </div>
          {snip === "end" && (
            <div className="fw-ends" lang="ja">
              {ends.map((c) => <button key={c} className={off.includes(c) ? "no" : off && c === links[goal].last ? "here" : ""} disabled={off.includes(c)} onClick={(e) => end(c, e.currentTarget)}>{c}{off.includes(c) && <i><Cross /></i>}</button>)}
            </div>
          )}
          {snip === "ask" && shown && place && <CutHand flight={flight} at={place[1]} />}
        </>
      ) : (
        <div ref={sheet} className={`fw-card volley climb ${phase}`}>
          {phase === "title" ? (
            <>
              <h2 className="fw-shout">登天</h2>
              <p className="kg-ja fw-quick" lang="ja"><Tiles src={v.src} /><small className="fw-zh" lang="zh-Hans">{v.zh}</small></p>
            </>
          ) : (
            <>
              <p className="kg-ja fw-grow" lang="ja" style={{ "--fs": `min(${Math.min(33, 332 / long).toFixed(1)}px, ${(79 / long).toFixed(2)}vw)` } as React.CSSProperties}>
                <Grow l={l} s={done ? l : phase === "slip" ? made ?? l : null} look={done ? "good" : phase === "slip" ? (made ? "bad" : "wait") : "ask"} late={!!fly && (done || (phase === "slip" && !!made))} box={box} />
              </p>
              <p className={phase === "slip" ? "fw-why" : "fw-zh"} lang="zh-Hans">{phase === "slip" ? <Why text={whyLink(l)} /> : l.zh}</p>
            </>
          )}
          <ol className="fw-steps" aria-label={`${good.length} / ${of}`}>
            {links.map((x, i) => (
              <li key={i} className={i < good.length ? (good[i] ? "done" : "done fixed") : i === k && phase !== "title" ? "now" : ""}>
                <span lang="ja" style={{ fontSize: `min(18px, ${(76 / of / ((x.join?.length ?? 0) + x.add.length + 2.1)).toFixed(2)}vw)` }}>{x.join}<i>＋</i>{x.add}</span>{i < good.length && <Tick />}
              </li>
            ))}
          </ol>
        </div>
      )}
      {fly && (
        <span key={fly.n} className={`fw-fly ${fly.tone}`} lang="ja" style={{ "--x": `${fly.from[0]}px`, "--y": `${fly.from[1]}px`, "--tx": `${fly.to[0]}px`, "--ty": `${fly.to[1]}px` } as React.CSSProperties} aria-hidden>{fly.kana}</span>
      )}
      {phase === "ask" && !small && BLACK.includes(l.key) && <Finger key={`a${k}`} flight={flight} at={l.key} after={3.2} onLead={() => ((helped.current = true), 0)} />}
      {phase === "slip" && <Finger key={k} flight={flight} at={l.key} after={at ? 3 : 0.7} />}
      <div className="fw-low">
        {phase === "ask" && <button className="fw-text" onClick={() => slip(null)}>想不出</button>}
        {phase === "over" && snip === "ask" && !shown && <button className="fw-text" onClick={show}>想不出</button>}
      </div>
    </>
  );
}

const Scissors = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
    <circle cx="6" cy="6.5" r="3" /><circle cx="6" cy="17.5" r="3" /><path d="M8.500 8.200L20 17.500M8.500 15.800L20 6.500" />
  </svg>
);
// What stands there so far, its last kana in the box, and what is to be put on.
function Grow({ l, s, look, late, box }: { l: Link; s: Put | null; look: "ask" | "bad" | "wait" | "good"; late: boolean; box: React.Ref<HTMLSpanElement> }) {
  // The word that has just come in lands behind what stood there.
  const cut = l.join && !s ? 1 - [...l.join].length : l.base.length;
  return (
    <span className={`fw-verb ${look}${l.join && !s ? " joins" : ""}`}>
      <Tiles src={l.base.slice(0, cut)} />
      {cut < 0 && <span className="fw-in">{l.base.slice(cut)}</span>}
      <span className={`fw-box${late ? " late" : ""}${s && !s.hit ? " cut" : ""}`} ref={box}>
        {!s ? l.last : s.hit || <s>{l.last}</s>}
        {look === "bad" && <i><Cross /></i>}
      </span>
      <span className="fw-tail" key={l.ja}>{s ? s.tail : askedAs(l)}</span>
    </span>
  );
}
