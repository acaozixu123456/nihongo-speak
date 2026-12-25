"use client";

import { useEffect, useRef, useState } from "react";
import { jstToday } from "@/lib/kintsugi-model";
import { VERB_LIST, cellKey, cellLevel, formOf, lineAsk, play as playKey, rightKey, type FormId, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { RULE, formsOf, inBits, grown, plotsOf } from "@/lib/verbs-isles";
import { dueVerbs, plainTail, sayAsk, sayText } from "@/lib/client/verbs";
import { unlock } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import type { Climate, Gunto } from "@/lib/world/gunto";
import { FingerSign } from "./Finger";
import { Drop, Form, FormName, Tiles } from "./bits";

const SEEN = "nihongo-speak:senba-sea"; // somebody has touched an island on this phone
const shapeOf = (v: Verb, f: FormId) => playKey(v, plainTail(f), rightKey(v, f));
const at = (e: React.PointerEvent) => [e.clientX / innerWidth, e.clientY / innerHeight] as const;

// 群岛: all of them from above. A finger moves the glass over the water, and a tap on an island lands there.
export default function Sea({ p, flight, onBack, onList, onVerb, onStart }: { p: VerbsProgress; flight: Flight | null; onBack: () => void; onList: () => void; onVerb: (v: Verb) => void; onStart: () => void }) {
  const [sea, setSea] = useState<Climate | null>(null);
  const [hand, setHand] = useState(false);
  const finger = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: number; x: number; y: number; t: number; far: number } | null>(null);
  useEffect(() => {
    try {
      setHand(!localStorage.getItem(SEEN));
    } catch {}
  }, []);
  useEffect(() => {
    let raf = 0, n = 0;
    const look = () => {
      raf = requestAnimationFrame(look);
      const g = flight?.gunto;
      if (!g) return;
      if (n++ % 12 === 0) setSea(g.sea);
      const f = finger.current;
      if (f) {
        const s = g.nearest();
        f.classList.toggle("on", !!s);
        if (s) f.style.transform = `translate(${s[0] * innerWidth}px, ${s[1] * innerHeight}px)`;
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
        {sea && <p className={`fw-rule ${sea}`} key={sea} lang="ja"><span>{RULE[sea][0]}</span><i>→</i><b>{RULE[sea][1]}</b></p>}
        <button className="fw-list" onClick={onList} aria-label={`全部动词，${n} / ${VERB_LIST.length}`}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M4 6h3M4 12h3M4 18h3M10.500 6H20M10.500 12H20M10.500 18H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
      </header>
      {hand && <div ref={finger} className="fw-finger" aria-hidden><i /><span><FingerSign /></span></div>}
      {dry > 0 && <div className="fw-foot"><button className="fw-go fw-water" onClick={onStart}><span>去浇水</span><small><Drop />{dry} 棵枯了</small></button></div>}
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

// One island from near by: what stands on it is what one can say. Touch a thing, or its word below, and it is said.
export function IslePage({ verb: v, p, flight, onBack, onStart }: { verb: Verb; p: VerbsProgress; flight: Flight | null; onBack: () => void; onStart: () => void }) {
  const has = inBits(grown(p)[v.id] ?? 0), forms = formsOf(v), all = [...forms, ...has.filter((f) => !forms.includes(f))];
  const [on, setOn] = useState<FormId | null>(null);
  const [open, setOpen] = useState<FormId[]>([]); // those not said yet that were asked for
  const dry = dueVerbs(p).includes(v);
  const off = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const grab = useRef<{ x: number; y: number; far: number } | null>(null);
  const plots = useRef(plotsOf(p, jstToday()));
  useEffect(() => {
    if (!flight) return;
    const i = VERB_LIST.indexOf(v);
    let g: Gunto | null = null, gone = false;
    flight.sail(plots.current, (q) => {
      if (gone) return;
      g = q;
      q.lift = 0.44;
      q.goTo(i);
    });
    const t = setTimeout(() => void sayText(v.src), 700);
    return () => {
      gone = true;
      clearTimeout(t);
      clearTimeout(off.current);
      if (g) (g.lift = 0), g.leave();
    };
  }, [flight, v]);
  const tell = (f: FormId) => {
    unlock();
    if (has.includes(f)) flight?.gunto?.touch(f);
    else setOpen((o) => (o.includes(f) ? o : [...o, f]));
    setOn(f);
    clearTimeout(off.current);
    off.current = setTimeout(() => setOn(null), 2600);
    void sayText(shapeOf(v, f).src);
  };
  const again = () => {
    unlock();
    void sayText(v.src);
  };
  const up = (e: React.PointerEvent) => {
    const l = grab.current, g = flight?.gunto;
    grab.current = null;
    if (!l || l.far > 9 || !g) return;
    const near = has.map((f) => [f, g.spot(f)] as const).flatMap(([f, s]) => (s ? [[f, Math.hypot(s[0] * innerWidth - e.clientX, s[1] * innerHeight - e.clientY)] as const] : [])).sort((a, b) => a[1] - b[1])[0];
    if (near && near[1] < 52) tell(near[0]);
    else again();
  };
  return (
    <>
      <div className="fw-page half isle">
        <div className="fw-sky" onPointerDown={(e) => { grab.current = { x: e.clientX, y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const l = grab.current; if (!l) return; const dx = e.clientX - l.x; l.far += Math.hypot(dx, e.clientY - l.y); flight?.gunto?.drag(dx, 0, innerHeight); Object.assign(l, { x: e.clientX, y: e.clientY }); }}
          onPointerUp={up} onPointerCancel={() => (grab.current = null)} />
        <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>
        <div className="fw-sheet">
          <button className="fw-word" onClick={again}>
            <span className="kg-ja" lang="ja"><Tiles src={v.src} /></span>
            <span className="fw-zh" lang="zh-Hans">{v.zh}</span>
          </button>
          <div className="fw-grid">
            {all.map((f) => {
              const s = shapeOf(v, f), got = has.includes(f);
              return (
                <button key={f} className={`${got ? "got" : "none"}${cellLevel(p.c[cellKey(f, v.fam)]) === 3 ? " fast" : ""}${on === f ? " on" : ""}`} onClick={() => tell(f)}>
                  {got || open.includes(f) ? <><span className="kg-ja" lang="ja"><Tiles src={s.src} /></span><small><FormName f={f} /></small></> : <b><FormName f={f} /></b>}
                </button>
              );
            })}
          </div>
          <div className="fw-story">
            {v.story.map((l, i) => {
              const a = lineAsk(v, i), s = playKey(v, l.tail, rightKey(v, formOf(l.tail)));
              return (
                <button key={i} onClick={() => { unlock(); void sayAsk(a); }}>
                  <span className="kg-ja" lang="ja"><Tiles src={l.before} /><Form s={s} tone="ok" /><Tiles src={l.after} /></span>
                  <span className="fw-zh" lang="zh-Hans">{l.zh}</span>
                </button>
              );
            })}
          </div>
          <div className="fw-stick"><button className={`fw-go${dry ? " fw-water" : ""}`} onClick={onStart}>{dry ? <><span>练一次，浇水</span><small><Drop /></small></> : "练这个词"}</button></div>
        </div>
      </div>
      {flight && on && has.includes(on) && <Tags flight={flight} v={v} list={[on]} />}
    </>
  );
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
