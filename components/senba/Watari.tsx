"use client";

import { useEffect, useRef, useState } from "react";
import { jstToday, plain, type Src } from "@/lib/kintsugi-model";
import { VERB_LIST, freely, type FormId, type Shape, type Verb, type VerbsProgress } from "@/lib/verbs-model";
import { STANDS, hopsOf, inBits, plotsOf } from "@/lib/verbs-isles";
import { FORM_IDS, hearAny, sayText, shapeOf, warmSay } from "@/lib/client/verbs";
import { LEGS, passing, stopAt, threeOf, tripWay, type Stop } from "@/lib/client/verbs-trip";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz } from "@/lib/client/fx";
import { stop as stopAudio, unlock } from "@/lib/client/player";
import type { Flight } from "@/lib/world/flight";
import type { Tabi } from "@/lib/world/tabi";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import { Ticket } from "./Token";
import { FormName, Gap, Mend, Mic, Tiles } from "./bits";

// 出海. Two tickets for the way to the next island, each for one form of its verb; whichever is said is the one that is taken,
// and gone for this trip. What is left lying comes again. The hard ones carry one over two islands at once.
// The mic stays on from the first pier to the last. Who can't speak now touches a ticket and picks the word.
type Hearing = "off" | "opening" | "live" | "voice" | "none" | "shut";
type Says = { k: "mend"; was: Src; f: FormId; done: boolean } | { k: "else"; src: Src } | { k: "show" } | { k: "gap" } | null;
const SEEN = "nihongo-speak:senba-trip";
const STUCK = 7000; // ms after which most of both is there to be read

export default function Watari({ p, flight, onBack, onSaid, onMiss, onEnd, onAgain }: {
  p: VerbsProgress; flight: Flight | null; onBack: () => void; onSaid: (v: Verb, f: FormId, clean: boolean) => void; onMiss: (v: Verb, f: FormId) => void; onEnd: (ms: number | null, by: FormId[]) => void; onAgain: () => void;
}) {
  const [way] = useState<Verb[]>(() => tripWay(p));
  const [now, setNow] = useState<Stop | null>(() => stopAt(p, way, 0, [], [])); // which verb it is about
  const [been, setBeen] = useState<number[]>([]); // where one has got off
  const [ready, setReady] = useState(false);
  const [ear, setEar] = useState<Hearing>("off");
  const [out, setOut] = useState(0); // still being judged
  const [says, setSays] = useState<Says>(null);
  const [took, setTook] = useState<FormId | null>(null); // the ticket that has just been used
  const [open, setOpen] = useState<{ f: FormId; of: Shape[]; no: string[] } | null>(null); // touched: three words to pick from
  const [end, setEnd] = useState<{ ms: number; best: boolean; old?: number; by: FormId[]; ever: FormId[]; fresh: FormId[] } | null>(null);
  const [first, setFirst] = useState(false), [over, setOver] = useState(false);
  const mic = useRef<Ear | null>(null), pill = useRef<HTMLButtonElement>(null), tabi = useRef<Tabi | null>(null);
  const r = useRef({ at: now, next: [] as Stop[], from: 0, by: [] as FormId[], left: [] as FormId[], peeked: false, to: 0, over: false, card: false, gone: false, missed: new Set<string>() });
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>[]>>({});
  const later = (ms: number, f: () => void, of = "all") => (timers.current[of] ??= []).push(setTimeout(f, ms));
  const drop = (...of: string[]) => (of.length ? of : Object.keys(timers.current)).forEach((k) => (timers.current[k]?.forEach(clearTimeout), (timers.current[k] = [])));

  useEffect(() => {
    try {
      setFirst((r.current.peeked = !localStorage.getItem(SEEN)));
    } catch {}
    if (!flight) return;
    const w = r.current, all = plotsOf(p, jstToday()), plot = (v: Verb) => all[VERB_LIST.indexOf(v)];
    w.gone = false;
    const home = all.filter((q) => q.known && !way.some((v) => v.id === q.id)).sort((a, b) => b.has.length - a.has.length)[0] ?? all[0];
    const plots = [home, ...way.map(plot)].map((q) => ({ ...q, known: true, fog: false, has: ["dic" as FormId, ...q.has.filter((f) => f !== "dic" && STANDS.has(f))] }));
    const size = () => {
      const g = tabi.current?.gunto, wide = innerWidth > innerHeight;
      if (g) (g.lift = wide ? 0.04 : w.card ? 0.24 : w.over ? 0 : 0.25), (g.shift = wide && !w.over ? 0.16 : 0);
    };
    addEventListener("resize", size);
    flight.voyage(all, plots, (t) => {
      if (w.gone) return;
      tabi.current = t;
      t.gunto.signs = false;
      size();
      t.offer(0, now!.two);
      t.asked = 1;
      t.onLand = (n) => {
        if (n < LEGS) return;
        w.over = true;
        w.to = performance.now();
        setOver(true);
        later(900, () => (size(), t.finish()));
        later(11600, () => close.current());
      };
      // Too late for that one: it is told, as if one had asked for it.
      t.onLate = () => late.current();
      setReady(true);
    });
    warmSay(now!.two.map((f) => shapeOf(now!.v, f).src));
    const hid = () => document.hidden && shut();
    document.addEventListener("visibilitychange", hid);
    return () => {
      w.gone = true;
      drop();
      shut();
      removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", hid);
      tabi.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);

  // What is asked next: on the way over two islands the verb of the second, else whatever waits at the next pier.
  const onward = useRef<(ms: number, said?: number) => void>(() => {});
  onward.current = (ms, said) => {
    const w = r.current;
    w.at = w.next.shift() ?? null;
    w.peeked = false;
    setOpen(null);
    if (w.at) warmSay(w.at.two.map((x) => shapeOf(w.at!.v, x).src));
    else shut();
    drop("says");
    setSays(null);
    drop("next");
    const go = () => (setTook(null), setFirst(false), setNow(w.at));
    if (said !== undefined) setBeen((b) => [...b, said]);
    if (ms) later(ms, go, "next");
    else go();
  };
  // ---- One of them is taken ----
  const take = (f: FormId, clean: boolean) => {
    const w = r.current, s = w.at, t = tabi.current;
    if (!s || !t) return;
    const { n, v, air } = s, to = n + (air ? 1 : hopsOf(f));
    w.from ||= performance.now();
    if (f !== "dic") {
      onSaid(v, f, clean && !w.missed.has(`${n}${f}`));
      w.by.push(f);
      buzz(1);
      mic.current?.mind(380);
      flight?.beat("gold", 0.4, 1 + 0.03 * n);
    }
    if (air) f !== "dic" && t.also(n - 1);
    else {
      w.left.push(...s.two.filter((x) => x !== f));
      t.take(n, f);
      const then = to < LEGS ? stopAt(p, way, to, w.by, w.left) : null, by = passing(way, n, f);
      if (then) t.offer(to, then.two);
      w.next = [by, then].filter((x) => !!x);
    }
    setTook(f);
    try {
      localStorage.setItem(SEEN, "1");
    } catch {}
    onward.current(520, f === "dic" ? undefined : n);
  };
  const say = (x: Says, ms: number) => {
    drop("says");
    setSays(x);
    later(ms, () => setSays(null), "says");
  };
  // Whoever stands there and doesn't know: all of both but the one kana that matters.
  useEffect(() => {
    if (!ready || !now || took || first || open || says || out) return;
    const id = setTimeout(() => ((r.current.peeked = true), setSays({ k: "gap" })), now.air ? STUCK / 2 : STUCK);
    return () => clearTimeout(id);
  }, [ready, now, took, first, open, says, out]);
  // Up there the time nearly stands still for as long as it is asked, and quite as long as somebody is speaking.
  useEffect(() => {
    const t = tabi.current;
    if (!t) return;
    t.pace = now?.air && !took && says?.k !== "show" ? (out || open || ear === "voice" ? "hold" : "wait") : "go";
    if (now) t.asked = now.n + 1;
  }, [now, took, out, open, ear, says, ready]);
  // Not to be had: both are read, and a boat of paper comes for him all the same.
  const late = useRef(() => {});
  const giveUp = () => {
    const w = r.current, s = w.at;
    if (!s || took || says?.k === "show") return;
    unlock();
    w.peeked = true;
    s.two.forEach((f) => onMiss(s.v, f));
    setOpen(null);
    drop("says");
    setSays({ k: "show" });
    void sayText(shapeOf(s.v, s.two[0]).src).then(() => {
      if (s.two[1] && w.at === s && !w.gone) void sayText(shapeOf(s.v, s.two[1]).src);
    });
    later(s.two[1] ? 2300 : 1500, () => w.at === s && take("dic", false), "says");
  };

  late.current = giveUp;
  // ---- By ear ----
  const shut = () => {
    mic.current?.close();
    mic.current = null;
    setEar("off");
    flight?.hush(false);
    if (tabi.current) tabi.current.loud = 1;
  };
  const listen = () => {
    if (mic.current) return shut();
    if (!flight || !ready) return;
    stopAudio();
    renewAudio();
    void flight.sound();
    setOpen(null);
    setEar("opening");
    flight.hush(true);
    if (tabi.current) tabi.current.loud = 0.4;
    let of: Stop | null = null;
    const e = new Ear(0.35, {
      live: () => setEar("live"),
      start: () => (setEar("voice"), (of = r.current.at)),
      level: (x) => pill.current?.style.setProperty("--lv", String(x)),
      fail: () => (shut(), setEar("shut")),
      end: (wav) => {
        const s = of;
        setEar("live");
        if (!s) return;
        setOut((x) => x + 1);
        void hearAny(s.v, wav).catch(() => null).then((x) => {
          if (r.current.gone) return;
          setOut((k) => k - 1);
          // That way has been gone already.
          if (s !== r.current.at) return;
          if (!x?.forms?.length) {
            if (!mic.current || tabi.current?.at.riding) return;
            setEar("none");
            return later(1300, () => setEar((k) => (k === "none" ? "live" : k)), "ear");
          }
          const f = x.forms.find((q) => s.two.includes(q)) ?? x.forms[0], src = freely(s.v).find((o) => o.kana === x.kana)?.src ?? x.ja ?? x.kana;
          if (x.ok && s.two.includes(f)) return take(f, !r.current.peeked);
          buzz(2);
          tabi.current?.shake();
          // Not one of the two: there is nothing to be put right about it, only not here.
          if (x.ok || !s.two.includes(f)) return say({ k: "else", src }, 1900);
          r.current.missed.add(`${s.n}${f}`);
          onMiss(s.v, f);
          drop("says");
          setSays({ k: "mend", was: src, f, done: false });
          later(900, () => setSays({ k: "mend", was: src, f, done: true }), "says");
          later(3600, () => setSays(null), "says");
        });
      },
    }, [0.42, 0.85], 4, true);
    mic.current = e;
    void e.open();
  };

  // ---- By hand ----
  const touch = (f: FormId) => {
    unlock();
    void flight?.sound();
    if (!now || took || !ready || says?.k === "show") return;
    r.current.peeked = true;
    setSays(null);
    drop("says");
    setOpen({ f, of: threeOf(now.v, f), no: [] });
  };
  const pick = (s: Shape) => {
    if (!open || !now || took || open.no.includes(s.kana)) return;
    if (s.kana === shapeOf(now.v, open.f).kana) {
      void sayText(s.src);
      return take(open.f, !open.no.length);
    }
    buzz(2);
    tabi.current?.shake();
    if (!open.no.length) (r.current.missed.add(`${now.n}${open.f}`), onMiss(now.v, open.f));
    setOpen({ ...open, no: [...open.no, s.kana] });
  };

  // What came of it; whoever has seen enough touches the picture.
  const close = useRef(() => {});
  close.current = () => {
    const w = r.current;
    if (w.card) return;
    w.card = true;
    drop();
    if (tabi.current) (tabi.current.gunto.lift = innerWidth > innerHeight ? 0.04 : 0.14), tabi.current.finish();
    const ms = Math.round(w.to - w.from), had = inBits(p.rides ?? 0), whole = w.by.length === LEGS, best = whole && !!p.sail && ms < p.sail;
    setEnd({ ms, best, old: p.sail, by: w.by, ever: [...new Set([...had, ...w.by])], fresh: w.by.filter((f, k) => !had.includes(f) && w.by.indexOf(f) === k) });
    onEnd(whole ? ms : null, w.by);
  };
  const live = ear !== "off" && ear !== "shut";
  const mend = says?.k === "mend" ? says : null, heard = live && says?.k === "else" ? says.src : null, told = first && !now?.n; // the very first time it says what is to be said
  return (
    <>
      <header className="fw-bar trip-bar">
        <button className="fw-back" aria-label="返回" onClick={onBack}>←</button>
        {!over && <ol className="trip-dots" aria-label={`第 ${(now?.n ?? LEGS - 1) + 1} 座，共 ${LEGS} 座`}>{way.map((v, k) => <li key={v.id} className={k === now?.n ? "now" : been.includes(k) ? "lit" : !now || k < now.n ? "over" : ""} />)}</ol>}
      </header>
      {now && !end && (
        <div className={`trip${ready ? " on" : ""}${open ? " picks" : ""}`}>
          <button ref={pill} data-new={!live && told ? "" : undefined} className={`fw-say ${live ? (ear === "voice" ? "voice" : "live") : ear}${out ? " judge" : ""}`} onClick={listen}>
            <span><i /><i /><Mic size={24} /></span>
            {heard ? <b className="heard kg-ja" lang="ja"><Tiles src={heard} /><em><Cross /></em></b> : ear === "shut" ? <b>麦克风没打开</b> : !live ? <b>开口说</b> : ear === "opening" ? <b>…</b> : ear === "none" ? <b>没听到</b> : <b>{now.two[1] ? "说一个" : "说出来"}</b>}
          </button>
          <div className="trip-word">
            <span key={now.v.id} className="kg-ja" lang="ja" style={{ "--n": plain(now.v.src).length } as React.CSSProperties}><Tiles src={now.v.src} /></span>
            <small lang="zh-Hans">{now.v.zh}</small>
          </div>
          {open ? (
            <div className="trip-three" key={open.f}>
              <button className="trip-of" aria-label="返回" onClick={() => setOpen(null)}><Ticket f={open.f} /><b><FormName f={open.f} v={now.v} /></b></button>
              {/* Of 来る only the reading differs, so that is what is written big. */}
              {open.of.map((s) => <button key={s.kana} className={open.no.includes(s.kana) ? "no" : took ? (s.kana === shapeOf(now.v, open.f).kana ? "ok" : "") : ""} onClick={() => pick(s)}><span className="kg-ja" lang="ja" style={{ "--n": Math.max(...open.of.map((x) => plain(now.v.cls === "k" ? x.kana : x.src).length)) } as React.CSSProperties}><Tiles src={now.v.cls === "k" ? s.kana : s.src} /></span>{open.no.includes(s.kana) && <Cross />}</button>)}
            </div>
          ) : (
            <div className={`trip-two${now.two[1] ? "" : " one"}`} key={now.n}>
              {now.two.map((f, k) => {
                const mine = took === f, right = shapeOf(now.v, f), fix = mend?.f === f ? mend : null, show = mine || says?.k === "show", shown = show && !mine, gap = !show && says?.k === "gap", n = { "--n": plain((fix && !fix.done ? fix.was : right.src)).length } as React.CSSProperties;
                return (
                  <button key={f} data-form={f} className={`${k ? "r" : "l"}${mine ? " ok" : took ? " gone" : ""}${says?.k === "else" ? " here" : ""}${fix ? " fix" : ""}${shown ? " shown" : ""}`} onClick={() => touch(f)}>
                    <Ticket f={f} />
                    <span className={!show && (told || gap || fix) ? "told" : ""}>
                      {!show && !fix && <b><FormName f={f} v={now.v} /></b>}
                      {fix ? <span className="kg-ja" lang="ja" style={n}><Mend was={fix.was} now={right.src} done={fix.done} /></span> : gap ? <span className="kg-ja" lang="ja" style={n}><Gap s={right} /></span> : (show || told) && <span className="kg-ja" lang="ja" style={n}><Tiles src={right.src} /></span>}
                    </span>
                    {hopsOf(f) > 1 && !mine && !now.air && <i className="far" lang="zh-Hans">飞 2 座</i>}
                    {mine && <Tick />}
                  </button>
                );
              })}
            </div>
          )}
          <button className="fw-text trip-out" disabled={!!took || says?.k === "show"} onClick={giveUp}>想不出</button>
        </div>
      )}
      {over && !end && <button className="trip-skip" aria-label="跳过" onClick={() => close.current()} />}
      {end && (
        <div className="trip-end">
          <p><b>{(end.ms / 1000).toFixed(end.ms < 99500 ? 1 : 0)}</b> 秒{end.best ? <em>最快</em> : end.old ? <small>最快 {(end.old / 1000).toFixed(1)}</small> : null}</p>
          <ul>{FORM_IDS.filter((f) => f !== "dic").map((f) => <li key={f} className={`${end.ever.includes(f) ? "had" : ""}${end.fresh.includes(f) ? " new" : end.by.includes(f) ? " by" : ""}`}><Ticket f={f} /></li>)}</ul>
          <button className="fw-go" onClick={onAgain}>再出海</button>
        </div>
      )}
    </>
  );
}
