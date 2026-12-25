"use client";

import { useEffect, useRef, useState } from "react";
import { jstToday, plain, type Src } from "@/lib/kintsugi-model";
import { VERB_LIST, cellKey, cellLevel, freely, play as playKey, rightKey, shape, type FormId, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { formsOf, inBits, grown, plotsOf } from "@/lib/verbs-isles";
import { onStage } from "@/lib/verbs-stage";
import { dueVerbs, hearAny, plainTail, sayAsk, sayText } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import type { Gunto } from "@/lib/world/gunto";
import { FingerSign } from "./Finger";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import { Token } from "./Token";
import { Drop, Form, FormName, Mend, Mic, Tiles, Turn } from "./bits";

const SEEN = "nihongo-speak:senba-sea"; // somebody has touched an island on this phone
const ONCE = 10; // so many get their water in one flight, and mostly a few more
const shapeOf = (v: Verb, f: FormId) => playKey(v, plainTail(f), rightKey(v, f));
const at = (e: React.PointerEvent) => [e.clientX / innerWidth, e.clientY / innerHeight] as const;

// 群岛: all of them from above. A finger moves the glass over the water, and a tap on an island lands there.
export default function Sea({ p, flight, onBack, onList, onVerb, onStart }: { p: VerbsProgress; flight: Flight | null; onBack: () => void; onList: () => void; onVerb: (v: Verb) => void; onStart: () => void }) {
  const [front, setFront] = useState<number | null>(null); // the island in front says its own 〜て
  const [hand, setHand] = useState(false);
  const finger = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: number; x: number; y: number; t: number; far: number } | null>(null);
  useEffect(() => {
    try {
      setHand(!localStorage.getItem(SEEN));
    } catch {}
  }, []);
  useEffect(() => {
    let raf = 0;
    const look = () => {
      raf = requestAnimationFrame(look);
      const g = flight?.gunto;
      if (!g) return;
      // The finger points at the island that speaks.
      const f = finger.current, s = f && g.nearest(), m = g.front(s ? s[2] : undefined), el = tag.current;
      f?.classList.toggle("on", !!s);
      if (f && s) f.style.transform = `translate(${s[0] * innerWidth}px, ${s[1] * innerHeight}px)`;
      setFront(m ? m.i : null);
      if (m && el) {
        const w = el.offsetWidth / 2 + 10;
        el.style.transform = `translate(${Math.min(innerWidth - w, Math.max(w, m.x * innerWidth))}px, ${m.y * innerHeight - 10}px) translate(-50%, -100%)`;
      }
    };
    look();
    return () => cancelAnimationFrame(raf);
  }, [flight]);
  const down = (e: React.PointerEvent) => {
    unlock();
    void flight?.sound();
    e.currentTarget.setPointerCapture(e.pointerId);
    setHand(false);
    last.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 };
    flight?.gunto?.grab();
  };
  const move = (e: React.PointerEvent) => {
    const l = last.current, now = performance.now();
    if (!l || l.id !== e.pointerId) return;
    const dx = e.clientX - l.x, dy = e.clientY - l.y;
    l.far += Math.hypot(dx, dy);
    if (l.far > 6) flight?.gunto?.drag(dx, dy, innerHeight, Math.max(0.004, (now - l.t) / 1000));
    Object.assign(l, { x: e.clientX, y: e.clientY, t: now });
  };
  const up = (e: React.PointerEvent) => {
    const l = last.current, g = flight?.gunto;
    last.current = null;
    g?.loose();
    if (!l || !g || l.far > 9 || e.type === "pointercancel") return;
    const i = g.hit(...at(e));
    if (i === null) return;
    try {
      localStorage.setItem(SEEN, "1");
    } catch {}
    onVerb(VERB_LIST[i]);
  };
  const n = VERB_LIST.filter((v) => v.known || p.v[v.id]).length, dry = dueVerbs(p).length;
  return (
    <>
      <div className="fw-sea" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e) => flight?.gunto?.drag(-e.deltaX, -e.deltaY, innerHeight, 0.1)} />
      <header className="fw-bar">
        <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>
        <button className="fw-list" onClick={onList} aria-label={`全部动词，${n} / ${VERB_LIST.length}`}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M4 6h3M4 12h3M4 18h3M10.500 6H20M10.500 12H20M10.500 18H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
      </header>
      <div className="fw-tags"><div ref={tag} hidden={front === null}>{front !== null && <span key={front} className="kg-ja" lang="ja"><Form s={shapeOf(VERB_LIST[front], "te")} tone="ok" /></span>}</div></div>
      {hand && <div ref={finger} className="fw-finger" aria-hidden><i /><span><FingerSign /></span></div>}
      {dry > 0 && <div className="fw-foot"><button className="fw-go fw-water" onClick={onStart}><span>去浇水</span><small><Drop />{dry > ONCE ? `这次 ${ONCE} 棵` : `${dry} 棵渴了`}</small></button></div>}
    </>
  );
}

// The words that belong to things on the island, each over its own.
export function Tags({ flight, v, list, fresh = false }: { flight: Flight; v: Verb; list: FormId[]; fresh?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      const all = [...(box.current?.children ?? [])] as HTMLElement[], put: [number, number, number][] = [];
      for (const el of all) {
        const s = flight.gunto?.spot(el.dataset.f as FormId);
        if (!s) continue;
        const w = el.offsetWidth / 2 + 4;
        let x = Math.min(innerWidth - w - 6, Math.max(w + 6, s[0] * innerWidth)), y = Math.max(74, s[1] * innerHeight - 26);
        // None over another.
        for (let k = 0; k < 6; k++) {
          const o = put.find(([a, b, c]) => Math.abs(a - x) < c + w && Math.abs(b - y) < 36);
          if (!o) break;
          y = o[1] + (y >= o[1] ? 37 : -37);
        }
        x = Math.round(x * 2) / 2;
        put.push([x, y, w]);
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [flight, list]);
  return (
    <div ref={box} className="fw-tags">
      {list.map((f) => <div key={f} data-f={f} className={fresh ? "new" : ""}><span className="kg-ja" lang="ja"><Form s={shapeOf(v, f)} tone="ok" /></span></div>)}
    </div>
  );
}

// One island from near by: somebody on a stage before it plays whatever form is said, or touched.
type Hearing = "off" | "opening" | "live" | "voice" | "think" | "none" | "other" | "shut";
const SAYS: Record<Hearing, string> = { off: "开口说", opening: "…", live: "说一个变形", voice: "在听", think: "…", none: "没听到", other: "没听懂", shut: "麦克风没打开" };
// Where each stands on the page: first those that every verb has, then what one wants, can and would, each always in its own
// place; then, close together in the last row, whichever there are of the rest.
const PLACES: FormId[] = ["dic", "nai", "masu", "te", "ta", "ba", "tai", "pot", "vol", "ren", "pass", "caus", "imp"];
// onGrow: a form of it was said that wasn't on the island yet.
export function IslePage({ verb: v, p, flight, onBack, onStart, onGrow }: { verb: Verb; p: VerbsProgress; flight: Flight | null; onBack: () => void; onStart: () => void; onGrow: (f: FormId) => void }) {
  const has = inBits(grown(p)[v.id] ?? 0), forms = formsOf(v), there = PLACES.map((f, i) => (i < 6 || forms.includes(f) || has.includes(f) ? f : null)), last = there.slice(9).filter(Boolean);
  const all = [...there.slice(0, there.slice(6, 9).some(Boolean) ? 9 : 6), ...last];
  while (!all.at(-1)) all.pop();
  const [on, setOn] = useState<FormId | null>(null); // what was asked for, or said; before that it is played as it is in the book
  const [open, setOpen] = useState<FormId[]>([]); // those not said yet that were asked for
  const [ear, setEar] = useState<Hearing>("off");
  const [heard, setHeard] = useState<boolean | null>(null); // the last thing said was right, or not
  const [slip, setSlip] = useState<{ was: Src; f: FormId; done: boolean } | null>(null);
  const [won, setWon] = useState<{ f: FormId; fly: boolean } | null>(null); // what has come up, until a small one of it has flown to its cell
  const [away, setAway] = useState(false); // something comes up on the island: nothing lies over it
  const dry = dueVerbs(p).includes(v);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const due = useRef<FormId | null>(null);
  const mic = useRef<Ear | null>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const grab = useRef<{ x: number; y: number; far: number } | null>(null);
  const plots = useRef(plotsOf(p, jstToday()));
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
  const calm = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAway(false);
    setSlip(null);
    setWon(null);
    // What was still to come up comes up, whether it is looked at or not.
    if (due.current) flight?.gunto?.grow(VERB_LIST.indexOf(v), [due.current]);
    due.current = null;
  };
  useEffect(() => {
    if (!flight) return;
    const i = VERB_LIST.indexOf(v);
    let g: Gunto | null = null, gone = false;
    // What is seen stands in the part of the screen that the page leaves free: above it, or on a wide one to its right.
    const lay = () => {
      if (!g) return;
      const wide = innerWidth > innerHeight;
      g.lift = wide ? 0.06 : 0.44;
      g.shift = wide ? (Math.min(innerWidth * 0.41, 480) + 18) / innerWidth : 0;
    };
    addEventListener("resize", lay);
    flight.sail(plots.current, (q) => {
      if (gone) return;
      g = q;
      lay();
      q.goTo(i);
    });
    later(1500, () => (g?.act("dic"), void sayText(v.src)));
    return () => {
      gone = true;
      calm();
      mic.current?.close();
      mic.current = null;
      flight.hush(false);
      removeEventListener("resize", lay);
      if (g) (g.lift = g.shift = 0), g.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, v]);
  const play = (f: FormId) => {
    const long = flight?.gunto?.act(f) ?? 0;
    setOn(f);
    void sayText(f === "dic" ? v.src : shapeOf(v, f).src);
    return long;
  };
  const show = (f: FormId) => (calm(), play(f));
  const tell = (f: FormId) => {
    unlock();
    deaf();
    if (!has.includes(f)) setOpen((o) => (o.includes(f) ? o : [...o, f]));
    show(f);
  };
  // ---- Said aloud, it is played ----
  const deaf = () => {
    mic.current?.close();
    mic.current = null;
    flight?.hush(false);
    setEar("off");
    setHeard(null);
  };
  const listen = () => {
    if (mic.current) return deaf();
    calm();
    stopAudio();
    renewAudio();
    setHeard(null);
    setEar("opening");
    flight?.hush(true);
    const e = new Ear(0.5, {
      live: () => setEar("live"),
      start: () => setEar("voice"),
      level: (x) => pill.current?.style.setProperty("--lv", String(x)),
      fail: () => (deaf(), setEar("shut")),
      end: async (wav) => {
        setEar("think");
        const r = await hearAny(v, wav).catch(() => null);
        if (mic.current !== e) return;
        mic.current = null;
        flight?.hush(false);
        // Two of them can be the same word (見られる: can be seen, is seen): then the one there is a cell for, and "can" first.
        const here = r?.forms?.filter((x) => all.includes(x)) ?? [], both = here.length ? here : (r?.forms ?? []), late = (x: FormId) => (x === on ? 4 : 0) + (has.includes(x) ? 2 : 0) + (x === "pass" ? 1 : 0);
        const f = [...both].sort((x, y) => late(x) - late(y))[0];
        if (!r || !f) {
          setEar(!r || r.none ? "none" : "other");
          if (r && !r.none) flight?.gunto?.act(null), setOn(null);
          return;
        }
        setEar("off");
        setHeard(r.ok);
        buzz(r.ok ? 1 : 2);
        if (!r.ok) {
          // Nobody there knows what that is. Then the kana that was wrong folds over into the right one, and they do.
          const was = freely(v).find((x) => x.kana === r.kana)?.src ?? r.ja ?? r.kana;
          flight?.gunto?.act(null);
          setOn(f);
          setSlip({ was, f, done: false });
          later(1500, () => {
            setSlip({ was, f, done: true });
            setOpen((o) => (o.includes(f) ? o : [...o, f]));
            play(f);
          });
          return;
        }
        const mine = !has.includes(f) && !open.includes(f);
        const end = Math.min(5.8, Math.max(2.7, show(f))) * 1000;
        later(end, () => setHeard(null));
        if (!mine) return;
        onGrow(f);
        // From memory, and for the first time: when it has been played, that comes up on the island there and then, and one
        // is taken close to see it.
        due.current = f;
        setWon({ f, fly: false });
        later(end, () => {
          due.current = null;
          setAway(true);
          const s = (flight?.gunto?.sprout(f) ?? 0) * 1000;
          later(Math.max(0, s - 900), () => setWon({ f, fly: true }));
          later(s, () => (setAway(false), flight?.gunto?.act(f)));
        });
      },
    });
    mic.current = e;
    void e.open();
  };
  const up = () => {
    const l = grab.current;
    grab.current = null;
    if (l && l.far < 9) (unlock(), deaf(), show(on ?? "dic"));
  };
  const a = onStage(v, on ?? "dic");
  return (
    <>
      <div className="fw-page half isle">
        <div className="fw-sky" onPointerDown={(e) => { grab.current = { x: e.clientX, y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const l = grab.current; if (!l) return; const dx = e.clientX - l.x; l.far += Math.hypot(dx, e.clientY - l.y); flight?.gunto?.drag(dx, 0, innerHeight); Object.assign(l, { x: e.clientX, y: e.clientY }); }}
          onPointerUp={up} onPointerCancel={() => (grab.current = null)} />
        <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>
        <button className={`fw-drill${dry ? " dry" : ""}${away ? " away" : ""}`} onClick={onStart}>{dry ? <><Drop />浇水</> : "练这个词"}</button>
        <div className="fw-sheet">
          <button ref={pill} className={`fw-say ${ear}${heard === null ? "" : heard ? " ok" : slip?.done ? " again" : " no"}${away ? " away" : ""}`} onClick={listen}>
            <span><i /><i /><Mic size={24} /></span>
            {heard === null ? <b>{SAYS[ear]}</b> : heard ? <b><Tick /></b> : slip?.done ? <b>再说一次</b> : <b><Cross /></b>}
          </button>
          <button className="fw-word" onClick={() => tell(on ?? "dic")}>
            <span key={slip ? "slip" : (on ?? "dic")} className={`kg-ja${heard && !slip ? " ok" : ""}`} lang="ja" style={{ "--n": plain(slip?.was ?? (on && on !== "dic" ? shapeOf(v, on).src : v.src)).length } as React.CSSProperties}>
              {slip ? <Mend was={slip.was} now={shapeOf(v, slip.f).src} done={slip.done} /> : on && on !== "dic" ? <Form s={shapeOf(v, on)} tone="ok" /> : <Tiles src={v.src} />}
            </span>
            <span className="fw-zh" lang="zh-Hans">{v.zh}</span>
          </button>
          {slip ? <div className="fw-one"><Turn v={v} tail={plainTail(slip.f)} whole /></div> : a ? (
            <button className="fw-one" onClick={() => { unlock(); void sayAsk(a); }}>
              <span className="kg-ja" lang="ja"><Tiles src={a.before} /><mark><Tiles src={shape(v, a.tail).src} /></mark><Tiles src={a.after} /></span>
              {a.zh && <span className="fw-zh" lang="zh-Hans">{a.zh}</span>}
            </button>
          ) : <div className="fw-one" />}
          <div className={`fw-grid${ear === "live" ? " live" : ""}${has.length || on || heard !== null ? "" : " first"}${last.length > 3 ? " full" : ""}`}>
            {all.map((f, i) => {
              if (!f) return <i key={i} />;
              const s = shapeOf(v, f), got = has.includes(f);
              return (
                <button key={f} style={{ "--i": i } as React.CSSProperties} data-form={f} className={`${got ? "got" : "none"}${won?.f === f ? " due" : ""}${v.cls === "1" && f in LONG ? " long" : ""}${cellLevel(p.c[cellKey(f, v.fam)]) === 3 ? " fast" : ""}${on === f ? " on" : ""}`} onClick={() => tell(f)}>
                  {(got || open.includes(f)) && !(slip && !slip.done && slip.f === f) ? <><span className="kg-ja" lang="ja" style={{ "--n": plain(s.src).length } as React.CSSProperties}><Tiles src={s.src} /></span><small><FormName f={f} v={v} />{got && <Tick />}</small></> : <b><FormName f={f} v={v} /></b>}
                  <Token f={f} />
                </button>
              );
            })}
          </div>
        </div>
        {won?.fly && <Fly f={won.f} onEnd={() => { setWon(null); buzz(1); flight?.gunto?.chime(); }} />}
      </div>
    </>
  );
}
const LONG = { pot: 1, pass: 1, caus: 1, vol: 1 };
// From where it stands on the island to its cell, there to stay as a stamp.
function Fly({ f, onEnd }: { f: FormId; onEnd: () => void }) {
  const box = useRef<HTMLSpanElement>(null), end = useRef(onEnd);
  useEffect(() => {
    const to = document.querySelector(`.fw-grid [data-form="${f}"] .fw-token`)?.getBoundingClientRect(), sheet = document.querySelector(".isle .fw-sheet")?.getBoundingClientRect();
    if (!to || !sheet || !box.current) return end.current();
    const wide = innerWidth > innerHeight, x = wide ? (sheet.right + innerWidth) / 2 : innerWidth / 2, y = wide ? innerHeight * 0.45 : sheet.top * 0.52, u = to.x + to.width / 2, w = to.y + to.height / 2;
    const at = (x: number, y: number, s: number, r: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;
    const a = box.current.animate([
      { transform: at(x, y, 2.2, -14), opacity: 0, easing: "cubic-bezier(0.2, 1.4, 0.4, 1)" },
      { transform: at(x, y - 14, 3.9, 0), opacity: 1, offset: 0.36, easing: "cubic-bezier(0.55, 0, 0.7, 0.5)" },
      { transform: at(u, w, 1, 7), opacity: 1 },
    ], { duration: 860, fill: "both" });
    a.onfinish = () => end.current();
    return () => a.cancel();
  }, [f]);
  return <span ref={box} className="fw-fly"><Token f={f} /></span>;
}

// After a flight. First the island with the most to show, from near by: its dry tree blooms, and two endings that were said for
// the first time come up, each under its own word. Then from above all the others at once. onEnd: that was seen, or enough of it.
export function Grew({ flight, before, now, onEnd }: { flight: Flight; before: VerbsProgress; now: VerbsProgress; onEnd: () => void }) {
  const [here, setHere] = useState<{ v: Verb; list: FormId[] } | null>(null);
  const [over, setOver] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => {
    let off = false;
    const day = jstToday(), old = plotsOf(before, day), done = plotsOf(now, day);
    // What few islands have so far comes first, so that it is not the same thing every time.
    const rare = (f: FormId) => done.filter((q) => q.has.includes(f)).length;
    const more = done.map((q, i) => ({ i, list: q.has.filter((f) => !old[i].has.includes(f)).sort((a, b) => rare(a) - rare(b)), wet: old[i].fog && !q.fog })).filter((q) => q.list.length || q.wet);
    const worth = (q: (typeof more)[number]) => Math.min(2, q.list.length) + (q.wet ? 1.5 : 0) + done[q.i].days * 0.3 + done[q.i].has.length * 0.05;
    const first = [...more].sort((a, b) => worth(b) - worth(a))[0], rest = more.filter((q) => q !== first);
    const wait = (s: number) => new Promise<void>((r) => flight.then(s, () => !off && r()));
    // From where most of the others are seen.
    const wide = () => {
      const all = rest.map((q) => flight.gunto!.list[q.i]), seen = (z: number) => all.filter((l) => l.z < z + 24 && l.z > z - 110);
      const z = all.map((l) => l.z + 6).reduce((a, b) => (seen(b).length > seen(a).length ? b : a), all[0].z + 6), l = seen(z);
      return { x: l.reduce((n, q) => n + q.x, 0) / l.length, z: z + 14 };
    };
    const end = () => {
      if (off) return;
      off = true;
      setHere(null);
      setOver(true);
      flight.sail(done);
      onEnd();
    };
    stop.current = end;
    // How it was, only that nothing comes up later without its word.
    const named = first?.list.slice(0, 2) ?? [];
    flight.sail(old.map((q, i) => ({ ...q, known: done[i].known, days: done[i].days, has: i === first?.i ? done[i].has.filter((f) => !named.includes(f)) : q.has })), async (g) => {
      if (off) return;
      g.signs = false;
      if (!first) return end();
      g.wide = 25;
      const l = g.list[first.i], side = first.i % 2 ? 1 : -1;
      g.see(l.x, l.z + 22);
      g.goTo(first.i, false, side * 0.4, -side * 0.1);
      await wait(1.6);
      if (first.wet) {
        g.clear(first.i);
        void sayText(VERB_LIST[first.i].src);
        await wait(1.3);
      }
      for (const f of named) {
        g.grow(first.i, [f]);
        await wait(0.35);
        setHere({ v: VERB_LIST[first.i], list: [f] });
        void sayText(shapeOf(VERB_LIST[first.i], f).src);
        await wait(1.15);
      }
      setHere(null);
      if (rest.length) {
        g.leave(wide());
        await wait(1.3);
        g.all(done);
        await wait(1.5);
      }
      end();
    });
    return () => {
      off = true;
      const g = flight.gunto;
      if (g) (g.lift = 0), (g.wide = 30), (g.signs = true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {here && <Tags flight={flight} v={here.v} list={here.list} fresh />}
      {!over && <button className="fw-skip" aria-label="跳过" onClick={() => stop.current()} />}
      {!over && <button className="fw-text fw-over" aria-hidden tabIndex={-1} onClick={() => stop.current()}>跳过</button>}
    </>
  );
}
