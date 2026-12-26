"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { jstToday, plain, type Src } from "@/lib/kintsugi-model";
import { VERB_LIST, cellKey, cellLevel, freely, shape, type FormId, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { formsOf, inBits, grown, plotsOf } from "@/lib/verbs-isles";
import { onStage } from "@/lib/verbs-stage";
import { dueVerbs, hearAny, plainTail, sayAsk, sayText, shapeOf, warmSay } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import type { HeardVerb } from "@/app/api/verbs/hear/route";
import type { Flight } from "@/lib/world/flight";
import type { Gunto } from "@/lib/world/gunto";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import { Sparks } from "./sparks";
import { Token } from "./Token";
import { Drop, Form, FormName, Mend, Mic, Tiles, Turn, secs } from "./bits";

// One island from near by. Over the stage before it hangs a dark lantern for each way its verb can be said. Night falls when the
// mic is on; whatever is said, in any order and one right after the other, goes up as a spark and lights its lantern, and
// somebody on the stage plays it. When all of them burn they are said once more as a song, and there are fireworks.
type Hearing = "off" | "opening" | "live" | "voice" | "none" | "other" | "shut";
type Phase = "rest" | "live" | "song" | "gala";
// Where each stands on the page: first those that every verb has, then what one wants, can and would, each always in its own
// place; then, close together in the last row, whichever there are of the rest.
const PLACES: FormId[] = ["dic", "nai", "masu", "te", "ta", "ba", "tai", "pot", "vol", "ren", "pass", "caus", "imp"];
const SIGN: Record<FormId, string> = { dic: "原形", nai: "ない", masu: "ます", te: "て", ta: "た", ba: "ば", tai: "たい", pot: "可能", vol: "意向", ren: "ながら", pass: "被动", caus: "使役", imp: "命令" };
const UP = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91]; // a note higher with each lantern
const SONG = [74, 71, 69, 71, 74, 76, 74, 79, 76, 74, 76, 79, 81];
const BEAT = 460;
const LONG = { pot: 1, pass: 1, caus: 1, vol: 1 };
const morae = (s: string) => s.replace(/[^{}ぁ-んァ-ヶー]+\{([^}]*)\}/g, "$1").replace(/[ゃゅょ]/g, "").length;
const seconds = (ms: number) => (ms < 9950 ? secs(ms) : String(Math.round(ms / 1000)));

// onSaid: a form of it was said, clean: without having looked. onLit: all of them were, in so many ms.
export function IslePage({ verb: v, p, flight, onBack, onStart, onSaid, onLit }: { verb: Verb; p: VerbsProgress; flight: Flight | null; onBack: () => void; onStart: () => void; onSaid: (f: FormId, clean: boolean) => void; onLit: (ms: number, clean: boolean) => void }) {
  const has = inBits(grown(p)[v.id] ?? 0);
  // The cells stay as they were when one came.
  const { all, cells, full } = useMemo(() => {
    const forms = formsOf(v), there = PLACES.map((f, i) => (i < 6 || forms.includes(f) || has.includes(f) ? f : null)), last = there.slice(9).filter(Boolean);
    const all = [...there.slice(0, there.slice(6, 9).some(Boolean) ? 9 : 6), ...last];
    while (!all.at(-1)) all.pop();
    return { all, cells: all.filter((f): f is FormId => !!f), full: last.length > 3 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  const [phase, setPhase] = useState<Phase>("rest");
  const [on, setOn] = useState<FormId | null>(null); // what was asked for, or said; before that it is played as it is in the book
  const [open, setOpen] = useState<FormId[]>([]); // those not said yet that were asked for
  const [lit, setLit] = useState<FormId[]>([]); // whose lantern burns
  const [peek, setPeek] = useState<FormId | null>(null); // looked at, while the mic is on
  const [next, setNext] = useState<FormId | null>(null); // nothing is said for a while: what about this one
  const [ear, setEar] = useState<Hearing>("off");
  const [heard, setHeard] = useState<boolean | null>(null); // the last thing said was right, or not
  const [slip, setSlip] = useState<{ was: Src; f: FormId; done: boolean } | null>(null);
  const [away, setAway] = useState(false); // something comes up on the island: nothing lies over it
  const [took, setTook] = useState<{ ms: number; best: boolean } | null>(null);
  const dry = dueVerbs(p).includes(v);
  const mic = useRef<Ear | null>(null);
  const pill = useRef<HTMLButtonElement>(null), sky = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null);
  const sparks = useRef<Sparks | null>(null);
  const grab = useRef<{ x: number; y: number; far: number } | null>(null);
  const plots = useRef(plotsOf(p, jstToday()));
  const lay = useRef<(down?: boolean) => void>(() => {});
  // This round: how many are still being judged, what burns, what was looked at, what is new for the island, from when to when.
  const r = useRef({ id: 0, round: 0, right: -9e9, brief: false, out: 0, lit: [] as FormId[], peeked: new Set<FormId>(), fresh: [] as FormId[], from: 0, to: 0, cast: [] as FormId[], ends: false });
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>[]>>({});
  const later = (ms: number, f: () => void, of = "all") => (timers.current[of] ??= []).push(setTimeout(f, ms));
  const drop = (...of: string[]) => (of.length ? of : Object.keys(timers.current)).forEach((k) => (timers.current[k]?.forEach(clearTimeout), (timers.current[k] = [])));
  const g = () => flight?.gunto ?? null;
  const at = VERB_LIST.indexOf(v);

  useEffect(() => {
    if (!flight || !sky.current) return;
    let q: Gunto | null = null, gone = false;
    const sp = (sparks.current = new Sparks(sky.current));
    // What is seen stands in the part of the screen that the page leaves free: above it, or on a wide one to its right.
    lay.current = (down = false) => {
      if (!q) return;
      const wide = innerWidth > innerHeight;
      q.lift = down ? 0 : wide ? 0.06 : 0.44;
      q.shift = wide && !down ? (Math.min(innerWidth * 0.41, 480) + 18) / innerWidth : 0;
    };
    const size = () => lay.current();
    addEventListener("resize", size);
    flight.sail(plots.current, (x) => {
      if (gone) return;
      q = x;
      lay.current();
      q.goTo(at);
      q.hang(cells.map((f) => SIGN[f]));
    });
    later(1500, () => (q?.act("dic"), void sayText(v.src)));
    const hid = () => document.hidden && mic.current && stopListening();
    document.addEventListener("visibilitychange", hid);
    return () => {
      gone = true;
      r.current.round++;
      drop();
      sp.clear();
      mic.current?.close();
      mic.current = null;
      flight.hush(false);
      removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", hid);
      if (!q) return;
      q.grow(at, r.current.fresh.splice(0), true);
      flight.galaOver();
      q.dusk(false);
      q.lift = q.shift = 0;
      q.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, v]);

  // ---- What the page shows of it, for so long ----
  const face = (f: FormId | null, right: boolean | null, hold = 0) => {
    drop("face");
    setSlip(null);
    setPeek(null);
    setOn(f);
    setHeard(right);
    if (hold) later(hold, () => (setOn(null), setHeard(null), setPeek(null)), "face");
  };
  const say = (f: FormId) => void sayText(f === "dic" ? v.src : shapeOf(v, f).src);
  // Touched. With the mic on it is only shown, and turned over again.
  const tell = (f: FormId) => {
    unlock();
    if (phase === "song" || phase === "gala") return skip();
    if (mic.current) {
      if (!r.current.lit.includes(f)) r.current.peeked.add(f);
      face(f, null, 2300);
      setPeek(f);
      g()?.act(f, true);
      wait();
      return;
    }
    drop();
    setEar("off");
    if (!has.includes(f)) setOpen((o) => (o.includes(f) ? o : [...o, f]));
    face(f, null);
    g()?.act(f);
    say(f);
  };

  // ---- The mic is on ----
  const wait = () => {
    drop("idle");
    setNext(null);
    const l = g()?.lamps;
    if (l) l.slack = null;
    later(6000, () => {
      const last = r.current.lit.at(-1), l = g()?.lamps;
      if (l) l.slack = last ? cells.indexOf(last) : null;
      setNext(cells.find((f) => !r.current.lit.includes(f)) ?? null);
    }, "idle");
    later(24000, () => stopListening(), "idle");
  };
  const listen = () => {
    if (phase === "song" || phase === "gala") return skip();
    if (mic.current) return stopListening();
    const w = r.current, q = g();
    if (!flight || !q || w.ends) return;
    drop();
    stopAudio();
    renewAudio();
    void flight.sound();
    if (w.lit.length >= cells.length) {
      w.lit = [];
      setLit([]);
    }
    if (!w.lit.length) {
      w.from = w.to = 0;
      w.peeked.clear();
      cells.forEach((_, i) => q.lamps?.light(i, false));
    }
    setTook(null);
    face(null, null);
    setAway(false);
    setEar("opening");
    setPhase("live");
    flight.hush(true);
    if (q.playing === undefined) q.act("dic");
    q.dusk(true);
    flight.beat("gust", 0.35);
    const e = new Ear(0.35, {
      live: () => (setEar("live"), wait()),
      start: (t) => {
        setEar("voice");
        w.from ||= t;
        drop("idle", "note");
        setNext(null);
      },
      level: (x) => pill.current?.style.setProperty("--lv", String(x)),
      fail: () => (stopListening(), setEar("shut")),
      end: (wav) => {
        const id = ++w.id, t = performance.now(), round = w.round;
        setEar("live");
        w.out++;
        const b = pill.current?.getBoundingClientRect(), s = innerWidth > innerHeight && sheet.current ? sheet.current.getBoundingClientRect().right : 0, mid = (s + innerWidth) / 2, y = b ? b.top : innerHeight * 0.45;
        sparks.current?.rise(id, [b ? b.left + 28 : mid, y + 20], [mid + [-96, 96, -66, 66][id % 4], y - 52 - 18 * (id % 3)]);
        wait();
        void hearAny(v, wav).catch(() => null).then((x) => {
          if (round !== w.round) return sparks.current?.fade(id); // that round is over
          w.out--;
          settle(id, t, x);
          if (w.ends && !w.out) wrap();
        });
      },
    }, [0.42, 0.85], 4, true);
    mic.current = e;
    void e.open();
  };
  const spot = (f: FormId) => () => {
    const s = g()?.lampAt(cells.indexOf(f));
    return s ? ([s[0] * innerWidth, s[1] * innerHeight] as const) : null;
  };
  // What it was is known, a few seconds after it was said; by then the next may have been.
  const settle = (id: number, t: number, x: HeardVerb | null) => {
    const w = r.current, sp = sparks.current, q = g();
    if (!x?.forms?.length) {
      sp?.fade(id);
      // Not while another is being celebrated: that was only a breath.
      if (mic.current && t - w.right > 2600) {
        drop("note");
        setEar(!x || x.none ? "none" : "other");
        later(1200, () => setEar((s) => (s === "none" || s === "other" ? "live" : s)), "note");
      }
      return;
    }
    if (!x.ok) {
      // Nobody there knows what that is. Then the kana that was wrong folds over into the right one, and they do.
      const f = x.forms[0], was = freely(v).find((o) => o.kana === x.kana)?.src ?? x.ja ?? x.kana;
      sp?.down(id, (sheet.current?.getBoundingClientRect().top ?? innerHeight / 2) + 6);
      sound(() => flight?.beat("fizz", 0.4, 0.8), 350);
      buzz(2);
      w.cast = [];
      w.peeked.add(f); // the right one is to be read now
      drop("cast");
      face(f, false);
      setSlip({ was, f, done: false });
      q?.act(null);
      q?.lamps?.nudge(cells.indexOf(f), 3);
      later(1100, () => (setSlip({ was, f, done: true }), g()?.act(f, true)), "face");
      later(4000, () => face(null, null), "face");
      return;
    }
    // Two of them can be the same word (見られる: can be seen, is seen): then both are lit, "can" first.
    const here = cells.filter((f) => x.forms!.includes(f)), of = here.length ? here : [x.forms[0]];
    w.to = Math.max(w.to, t);
    w.right = performance.now();
    of.forEach((f, k) => {
      const i = cells.indexOf(f), me = k ? ++w.id : id, first = !w.lit.includes(f), clean = !w.peeked.has(f);
      if (k) sp?.split(id, me);
      if (first) {
        if (i >= 0) w.lit.push(f);
        if (!has.includes(f) && !w.fresh.includes(f)) w.fresh.push(f);
        onSaid(f, clean);
      }
      const n = w.lit.length, all = first && n === cells.length && k === of.length - 1;
      later(k * 170, () => sp?.go(me, i < 0 ? () => null : spot(f), () => {
        const l = g()?.lamps;
        if (first) l?.light(i);
        else l?.nudge(i, 3), l?.flare(i, 0.7);
        if (l) l.heat = Math.min(1, l.heat + 0.3);
        sound(() => first ? flight?.twang(UP[n - 1] ?? 91, 0.75) : flight?.beat("wood", 0.3), 420);
        buzz(1);
        setLit([...w.lit]);
        if (n === 3) warmSay(cells.map((c) => (c === "dic" ? v.src : shapeOf(v, c).src)));
        if (all) finish();
      }), "go");
      w.cast.push(f);
    });
    if (!timers.current.cast?.length) act();
  };
  // Its own sounds are not to be taken for a voice.
  const sound = (f: () => void, ms: number) => (mic.current?.mind(ms), f());
  // Each is played as soon as the one before has been seen, the quicker the more are waiting.
  const act = () => {
    drop("cast");
    const w = r.current, f = w.cast.shift();
    if (!f) return;
    face(f, true, 2600);
    g()?.act(f, true);
    later(w.cast.length ? 850 : 1300, act, "cast");
  };
  const shut = () => {
    mic.current?.close();
    mic.current = null;
    drop("idle", "note");
    setNext(null);
    setEar("off");
    const l = g()?.lamps;
    if (l) l.slack = null;
  };
  // Said enough for now. What is still being judged is waited for.
  const stopListening = () => {
    shut();
    r.current.ends = true;
    if (!r.current.out) wrap();
    else later(5000, () => (r.current.round++, (r.current.out = 0), wrap()), "ends");
  };
  const wrap = () => {
    const w = r.current, q = g();
    drop("ends");
    if (!w.ends) return;
    w.ends = false;
    if (w.lit.length >= cells.length) return;
    flight?.hush(false);
    const some = w.fresh.splice(0);
    if (!some.length || !q) return void (setPhase("rest"), q?.dusk(false));
    // What is new comes up on the island there and then.
    later(700, () => {
      face(null, null);
      setAway(true);
      setPhase("rest");
      q.dusk(false);
      later(q.raise(some) * 1000, () => (setAway(false), q.act("dic")));
    });
  };
  // ---- All of them burn ----
  const finish = () => {
    const w = r.current, ms = Math.max(1, w.to - w.from), was = p.fire?.[v.id];
    shut();
    w.ends = false;
    w.out = 0;
    w.round++;
    sparks.current?.idle();
    drop("cast", "ends", "face");
    setTook({ ms, best: was === undefined || ms < was });
    onLit(ms, !w.peeked.size);
    setPhase("song");
    flight?.beat("clang", 0.3, 0.8, 0.1);
    // They come in the order in which they have been said. Whoever has heard that song before only gets its run of notes.
    const said = w.lit.map((f) => [f, cells.indexOf(f)] as const);
    w.brief = was !== undefined;
    if (w.brief) {
      said.forEach(([, i], k) => later(200 + k * 95, () => (g()?.lamps?.flare(i, 1.3), g()?.lamps?.nudge(i, 2.2), flight?.twang(UP[k] ?? 91, 0.6))));
      return void later(700 + said.length * 95, feast);
    }
    let t = 650;
    said.forEach(([, i], k) => later(120 + k * 38, () => (g()?.lamps?.flare(i, 1.2), g()?.lamps?.nudge(i, 1.6))));
    said.forEach(([f, i], k) => {
      const long = Math.max(2, Math.ceil((morae(f === "dic" ? v.src : shapeOf(v, f).src) * 118 + 240) / BEAT));
      later(t, () => {
        face(f, true);
        g()?.act(f, true);
        say(f);
        g()?.lamps?.flare(i, 1.3);
        g()?.lamps?.nudge(i, 2.4);
        flight?.twang(SONG[k % SONG.length], 0.6);
        flight?.beat("boom", 0.5);
      });
      for (let b = 1; b < long * 2; b++) later(t + (b * BEAT) / 2, () => flight?.beat(b % 2 ? "wood" : "boom", b % 2 ? 0.16 : 0.24, b % 2 ? 1.2 : 1.5));
      t += long * BEAT;
    });
    later(t + 100, feast);
  };
  const feast = () => {
    const w = r.current, q = g();
    drop();
    if (!q || !flight) return over();
    setPhase("gala");
    flight.hush(false);
    lay.current(true);
    face(null, null);
    q.act("vol");
    const s = flight.gala(w.fresh.splice(0), /[一-龯々]/.exec(v.id)?.[0] ?? v.id[0], w.brief);
    later(s * 1000, over);
  };
  const over = () => {
    drop();
    flight?.galaOver();
    lay.current();
    g()?.dusk(false);
    g()?.act("dic");
    face(null, null);
    setPhase("rest");
  };
  const skip = () => (stopAudio(), phase === "song" ? feast() : over());
  const up = () => {
    const l = grab.current;
    grab.current = null;
    if (l && l.far < 9) tell(on ?? "dic");
  };

  const a = onStage(v, on ?? "dic"), live = phase === "live", n = lit.length, best = took?.ms ?? p.fire?.[v.id];
  const word = heard === false && !slip?.done ? <b><Cross /></b>
    : live ? (ear === "none" ? <b>没听到</b> : ear === "other" ? <b>没听懂</b> : ear === "opening" ? <b>…</b> : n ? <b key={n} className="n">{n}<small> / {cells.length}</small></b> : <b>说 <span className="kg-ja" lang="ja">{v.id}</span></b>)
    : ear === "shut" ? <b>麦克风没打开</b> : <><b>{took ? "再来一次" : n ? "接着说" : "开口说"}</b>{best && <small className={took?.best ? "best" : ""}>{took && <Tick />}{seconds(best)} 秒</small>}</>;
  return (
    <>
      <div className={`fw-page half isle ${phase}`}>
        <div className="fw-sky" onPointerDown={(e) => { grab.current = { x: e.clientX, y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const l = grab.current; if (!l) return; const dx = e.clientX - l.x; l.far += Math.hypot(dx, e.clientY - l.y); g()?.drag(dx, 0, innerHeight); Object.assign(l, { x: e.clientX, y: e.clientY }); }}
          onPointerUp={up} onPointerCancel={() => (grab.current = null)} />
        <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>
        <button className={`fw-drill${dry ? " dry" : ""}${away || phase !== "rest" ? " away" : ""}`} onClick={onStart}>{dry ? <><Drop />浇水</> : "练这个词"}</button>
        <div ref={sheet} className="fw-sheet">
          <button ref={pill} data-new={!live && !has.length && !n ? "" : undefined} className={`fw-say ${live ? (ear === "voice" ? "voice" : "live") : ear}${heard === false && !slip?.done ? " no" : ""}${away || phase === "song" ? " away" : ""}`} onClick={listen} aria-label={live ? `停，${n} / ${cells.length}` : undefined}>
            <span><i /><i /><Mic size={24} /></span>
            {word}
          </button>
          <button className="fw-word" onClick={() => tell(on ?? "dic")}>
            <span key={slip ? "slip" : (on ?? "dic")} className={`kg-ja${heard && !slip ? " ok" : ""}`} lang="ja" style={{ "--n": plain(slip?.was ?? (on && on !== "dic" ? shapeOf(v, on).src : v.src)).length } as React.CSSProperties}>
              {slip ? <Mend was={slip.was} now={shapeOf(v, slip.f).src} done={slip.done} /> : on && on !== "dic" ? <Form s={shapeOf(v, on)} tone="ok" /> : <Tiles src={v.src} />}
            </span>
            <span className="fw-zh" lang="zh-Hans">{v.zh}</span>
          </button>
          {slip ? <div className="fw-one"><Turn v={v} tail={plainTail(slip.f)} whole /></div> : a ? (
            <button className="fw-one" onClick={() => { unlock(); if (phase === "rest") void sayAsk(a); }}>
              <span className="kg-ja" lang="ja"><Tiles src={a.before} /><mark><Tiles src={shape(v, a.tail).src} /></mark><Tiles src={a.after} /></span>
              {a.zh && <span className="fw-zh" lang="zh-Hans">{a.zh}</span>}
            </button>
          ) : <div className="fw-one" />}
          <div className={`fw-grid${live ? " live" : ""}${full ? " full" : ""}`}>
            {all.map((f, i) => {
              if (!f) return <i key={i} />;
              const s = shapeOf(v, f), burns = lit.includes(f), got = live ? burns : has.includes(f), shown = live ? burns || peek === f : got || burns || open.includes(f);
              return (
                <button key={f} style={{ "--i": i } as React.CSSProperties} data-form={f} className={`${got ? "got" : "none"}${burns && phase !== "rest" ? " burns" : ""}${live && (next ?? (n || on ? null : "dic")) === f ? " next" : ""}${v.cls === "1" && f in LONG ? " long" : ""}${cellLevel(p.c[cellKey(f, v.fam)]) === 3 ? " fast" : ""}${on === f ? " on" : ""}`} onClick={() => tell(f)}>
                  {shown ? <><span className="kg-ja" lang="ja" style={{ "--n": plain(s.src).length } as React.CSSProperties}><Tiles src={s.src} /></span><small><FormName f={f} v={v} />{got && <Tick />}</small></> : <b><FormName f={f} v={v} /></b>}
                  <Token f={f} sign={v.id[0]} />
                </button>
              );
            })}
          </div>
        </div>
        <div ref={sky} className="fw-sparks" aria-hidden />
        {phase === "gala" && <button className="fw-skip" aria-label="跳过" onClick={skip} />}
      </div>
    </>
  );
}
