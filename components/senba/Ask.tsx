"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BLACK, hung, hungBlind, isOther, play as playKey, rightShapes, shape, OTHERS, spoken, askedTag, FINE_MS, type Key, type Pane, type Shape } from "@/lib/verbs-model";
import { hearVerb, hidOnce, isFast, learnt, readMs, readTaught, sayAsk, sayText, warmSay, type Play, type Result } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz, verdict } from "@/lib/client/fx";
import { rich } from "@/lib/kintsugi-model";
import { omenOf } from "@/lib/verbs-omen";
import { progress as soundAt } from "@/lib/client/player";
import type { Flight, Grade } from "@/lib/world/flight";
import { seedOf } from "@/lib/world/washi";
import { Tick } from "@/components/kintsugi/Signs";
import Finger from "./Finger";
import { Tiles, Turn, Word, labelsOf, secs } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const gradeOf = (ms: number | null): Grade => (isFast(ms) ? "fast" : ms !== null && ms <= FINE_MS + 900 ? "fine" : "ok");
export type Hand = { current: ((k: Pane | null) => void) | null }; // what a finger on a window does just now; null: a tap beside them
// The towers for a card, put up while the sentence before it is still being said.
export const pose = (flight: Flight, card: Play, voice: boolean, id: string) => {
  const { keys, labels } = signs(card, voice, id);
  flight.ask(labels, { keys, blank: voice && !(card.word && card.tail), id });
};
// The windows and what is on them. Where only the meaning is given, its own row doesn't tell which verb it is.
function signs(card: Play, voice: boolean, id: string): { keys: Pane[]; labels: Partial<Record<Pane, string>> } {
  const { v } = card.ask, form = card.tail ? card.ask.form : null, labels = labelsOf(v);
  if (voice || card.word) return { keys: hung(v, form), labels };
  const { keys, row } = hungBlind(card.ask, form, seedOf(id) % 97);
  return { keys, labels: { ...labels, ...(row && Object.fromEntries(OTHERS.map((k, i) => [k, row[i]]))) } };
}

type Slip = { shape?: Shape; kana?: string; key: Pane | null };
type Phase = "ask" | "judge" | "again" | "slip" | "right"; // again: it was another verb; this one is told now, and still to be changed

// One rack of drums: a sentence whose verb is still as in the dictionary, with the kana that has to change in a box.
// Answered by touching the drum of the new one, which flies into the box, or aloud: then the voice's first moment is
// what is timed, and the crane goes once it has been judged. Who has never played is shown where to touch.
export default function Ask({ id, card, run: streak, peek, voice, flight, hand, onResult, onNext, onNoMic, onRedo }: {
  id: string;
  card: Play;
  run: number; // right in a row so far: the longer, the shorter the way to the next
  peek: () => { id: string; card: Play } | null; // what is asked next, if it follows straight on
  voice: boolean;
  flight: Flight;
  hand: Hand;
  onResult: (r: Result, key: Key) => void;
  onNext: (on?: boolean) => void; // on: what is being said may go on
  onNoMic: () => void;
  onRedo: () => void; // a slip that the ear got wrong: taken back
}) {
  const { ask } = card;
  const v = ask.v;
  const [phase, setPhase] = useState<Phase>("ask");
  const [shown, setShown] = useState<Shape | null>(null);
  const [slip, setSlip] = useState<Slip | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const [word, setWord] = useState(card.word);
  const [run, setRun] = useState(false); // the time is running
  const [mic, setMic] = useState<"off" | "opening" | "live" | "voice">("off");
  const [unheard, setUnheard] = useState(0);
  const [turn, setTurn] = useState(0); // the mic opened once more
  const [away, setAway] = useState(false); // the sheet has been read
  const [flown, setFlown] = useState(false); // the crane is through the window
  const [up, setUp] = useState(false); // it comes down once the towers can be read
  const [whole, setWhole] = useState<number | null>(null), wholeAt = useRef<number | undefined>(undefined); // from the sheet's coming down to the answer
  const upAt = useRef(0);
  const hurry = useRef(false);
  const goAt = useRef(0);
  const took = useRef<number | null>(null);
  const gone = useRef(false);
  const orb = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLSpanElement>(null);
  const ear = useRef<Ear | null>(null);
  const phaseNow = useRef<Phase>("ask");
  const cb = useRef({ onResult, onNext, onNoMic });
  cb.current = { onResult, onNext, onNoMic };
  const to = (p: Phase) => {
    phaseNow.current = p;
    setPhase(p);
  };
  const best = rightShapes(ask, false)[0];
  // The hand: at once the very first time; for the first verb that only drops its る, for the first window of the small
  // tower, and from then on, only if nothing comes.
  const [taught] = useState(readTaught);
  const calm = taught.n < 3;
  // Only its meaning is given, and that is new: the verb is there for a moment first, and then has to be remembered.
  const ghost = !card.word && taught.hid < 3;
  const guide = voice || !card.word ? null : (best.key === "ped" && !taught.ped) || (BLACK.includes(best.key) && !taught.small) ? 2.2 : ([0.6, 3, 5][taught.n] ?? null);
  const helped = useRef(false);
  const [fly, setFly] = useState<{ n: number; kana: string; tone: "ok" | "bad"; from: [number, number]; to: [number, number] } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sheet.current!;
    flight.hung(el);
    // What the answer adds below hangs over the towers, which are behind us by then.
    if (phase !== "right" && phase !== "judge") flight.sheet = flight.hangs;
  });
  // When it is to be said and the word or its ending has to be found, the drums don't give it away.
  const mute = voice && phase === "ask" && !(word && card.tail);

  useEffect(() => {
    gone.current = false;
    if (flight.posed !== id) pose(flight, card, voice, id);
    const warm = setTimeout(() => (flight.kitted(), void warmSay([best.ja])), 600);
    goAt.current = Infinity;
    // First the sheet, and then the towers; only when both are there the time begins.
    let raf = 0, t: ReturnType<typeof setTimeout> | undefined;
    const t0 = performance.now(), look = () => {
      const now = performance.now(), late = now - t0 > 3500;
      if (!upAt.current && (late || flight.nearly)) (setUp(true), (upAt.current = now));
      if (!flight.legible && !late) return void (raf = requestAnimationFrame(look));
      const read = ghost ? Math.max(readMs(card) + 1300, 2000) : readMs(card);
      if (ghost) hidOnce();
      // Whoever knows it is as quick as the towers let one be.
      upAt.current = Math.max(upAt.current, now - 700);
      goAt.current = Math.max(now, upAt.current + read);
      setUp(true);
      t = setTimeout(() => setRun(true), goAt.current - now);
    };
    look();
    return () => {
      gone.current = true;
      cancelAnimationFrame(raf);
      clearTimeout(t);
      clearTimeout(warm);
      flight.hush(false);
      flight.weigh(false);
      flight.loud = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    flight.label(signs(card, voice, id).labels, mute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, v, mute]);

  useEffect(() => {
    if (!voice) return;
    setMic("opening");
    flight.hush(true);
    // About eight sounds a second.
    const say = playKey(v, ask.tail, best.key).kana.length / 8;
    const e = new Ear(say, {
      live: () => {
        // The mic taking its time to open isn't the speaker being slow.
        if (goAt.current < Infinity) goAt.current = Math.max(goAt.current, performance.now());
        setMic("live");
      },
      start: (at) => {
        took.current = Math.max(200, at - goAt.current);
        setWhole((wholeAt.current = at - upAt.current));
        setMic("voice");
      },
      level: (x) => {
        orb.current?.style.setProperty("--lv", String(x));
        flight.loud = x;
      },
      end: (wav) => {
        setMic("off");
        flight.hush(false);
        flight.loud = 0;
        void judge(wav);
      },
      fail: () => {
        flight.hush(false);
        cb.current.onNoMic();
      },
    });
    ear.current = e;
    void e.open();
    // Away from the page the mic goes dead without a word; it opens again with a tap on it.
    const hide = () => {
      if (!document.hidden || phaseNow.current !== "ask") return;
      e.close();
      setMic("off");
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      e.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice, turn]);

  function reopen() {
    renewAudio();
    void flight.sound();
    goAt.current = performance.now();
    took.current = null;
    setTurn((n) => n + 1);
  }

  // The sentence is heard whole, then on to the next; a voice that isn't there yet isn't waited for long.
  async function hearIt() {
    let over = false;
    void sayAsk(ask).then(() => (over = true));
    const t0 = performance.now();
    while (!over && !gone.current) {
      await wait(60);
      const spent = performance.now() - t0;
      if ((spent > 1600 && soundAt().at === 0) || spent > 9000) break;
    }
  }

  async function judge(wav: Blob) {
    if (phaseNow.current !== "ask" || gone.current) return;
    hold();
    to("judge");
    setShown(best);
    setMs(took.current);
    flight.weigh(true);
    const heard = hearVerb(card, wav).catch(() => null);
    const said = hearIt();
    const h = await Promise.race([heard, said.then(() => wait(4500)).then(() => null)]);
    if (gone.current) return;
    flight.weigh(false);
    if (!h || h.none) {
      // Nothing to go by: said again, nothing counted. The second time it is let go.
      await said;
      if (gone.current) return;
      if (unheard >= 1) return cb.current.onNext();
      setShown(null);
      setMs(null);
      took.current = null;
      goAt.current = performance.now();
      to("ask");
      setUnheard((n) => n + 1);
      setTurn((n) => n + 1);
      return;
    }
    if (h.ok) return finish(best, took.current, said);
    miss({ key: h.key as Key | null, kana: h.kana, shape: h.key ? playKey(v, ask.tail, h.key as Key) : undefined }, !!h.other);
  }

  // Through the window; then the verb flies behind the crane on kites while the sentence is read out, and they fold into one
  // more crane. The towers after it rise while its last words are said. A tap anywhere goes straight on.
  // At once: then no time is lost on it, and the next towers stand close behind; every fifth of them has it all the same.
  // Soon after: the sentence is heard, and its last word while the next sheet is coming down.
  async function through(key: Key, o: { grade: Grade; fixed?: boolean }, said?: Promise<void>) {
    // The first time in a flight that an ending means this, there is time to see what it does.
    const omen = omenOf(ask.tail, ask.after), first = flight.unheard(omen), on = !said && !o.fixed && !first && o.grade === "fast" && (streak + 1) % 5 ? peek() : null;
    const s = playKey(v, ask.tail, key), head = [...s.ja].length - s.hit.length - s.tail.length, bare = s.ja.replace(/[、。…！？\s]/g, ""), word = { ja: bare, src: s.src, head };
    if (on) {
      const t = flight.right(key, { ...o, omen, word, swift: true, secs: 0.6 });
      void wait(140).then(() => (gone.current ? undefined : sayText(s.src)));
      await wait(t * 1000 + 70);
      if (gone.current) return;
      setFlown(true);
      flight.follow(spoken(ask), seedOf(v.id));
      pose(flight, on.card, voice, on.id);
      await wait(330);
      if (!gone.current) cb.current.onNext(true);
      return;
    }
    const text = spoken(ask), grand = (streak + 1) % 5 === 0, runs = !grand && !said && !o.fixed && (o.grade === "fine" || (first && o.grade === "fast")), least = runs ? (first ? 1500 : 900) : grand ? 2000 : streak < 3 ? 1750 : streak < 7 ? 1450 : 1200, secsOf = said ? 1.6 : Math.max(1.3, Math.min(3.2, 0.1 + text.length / 7.5));
    flight.tow([...bare].map((ch, i) => ({ ch, part: i < head ? 0 : 1 })), head);
    const t = flight.right(key, { ...o, omen, word, secs: secsOf });
    // It is read out from the first beat of the flight: the crane goes through the paper to it.
    let over = false, posed = false;
    void (said ?? wait(260).then(() => (gone.current ? undefined : hearIt()))).then(() => (over = true));
    await wait(t * 1000 + 70);
    if (gone.current) return;
    setFlown(true);
    flight.said(text, seedOf(v.id), secsOf);
    setTimeout(() => !gone.current && setAway(true), least - 420);
    const t0 = performance.now();
    for (;;) {
      await wait(40);
      if (gone.current) return;
      const spent = performance.now() - t0, a = soundAt(), left = over ? 0 : a.at > 0 && a.of ? a.of - a.at : 9;
      const go = (hurry.current && spent > 350) || ((over || left < (runs ? 0.9 : 0.35)) && spent > least);
      // The next towers come up while the last words are said, except when there is something to see.
      if (!posed && (go || (grand ? spent > least - 1000 && left < 1.1  : runs ? spent > (first ? 720 : 350) && left < 2 : spent > Math.max(560, least - 1000) && left < 1.5))) {
        posed = true;
        const n = peek();
        if (n) pose(flight, n.card, voice, n.id);
      }
      if (go) break;
    }
    cb.current.onNext(runs);
  }
  function finish(s: Shape, t: number | null, said?: Promise<void>) {
    if (t !== null) t = Math.round(t);
    if (!said && t !== null) setWhole((wholeAt.current = performance.now() - upAt.current));
    hold();
    to("right");
    setShown(s);
    setMs(t);
    verdict("right", true);
    buzz();
    // 瞬 is for the time that is shown, from the first sight of the sheet.
    const grade = word && !card.word ? "ok" : gradeOf(t === null ? null : (wholeAt.current ?? t));
    cb.current.onResult({ right: true, ms: t, whole: wholeAt.current, gaveWord: word && !card.word }, s.key);
    void through(s.key, { grade }, said);
  }

  function miss(s: Slip | null, wrongWord = false) {
    const counted = phaseNow.current === "again";
    to("slip");
    setSlip(s);
    setShown(null);
    setMs(null);
    // One drum to look at, also where two would do.
    flight.wrong(s?.key ?? null, [best.key]);
    verdict("wrong", true);
    buzz(2);
    if (!counted) cb.current.onResult({ right: false, ms: null, wrongWord }, best.key);
  }
  // Another verb's window: its tower goes down, the verb is told, and to change it is still up to the player.
  function other(k: Pane) {
    to("again");
    setWord(true);
    flight.wrong(k, [], true);
    verdict("wrong", true);
    buzz(2);
    cb.current.onResult({ right: false, ms: null, wrongWord: true }, best.key);
  }

  // The line is broken once, for the longest that the verb will be in it, and stays so: nothing moves while one looks for
  // what to do. undefined: still to be measured. null: it runs over the edge all the same and breaks where it likes.
  const nth = rich(ask.before).length;
  const [cuts, setCuts] = useState<number[] | null>();
  const probe = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (cuts !== undefined || !probe.current) return;
    const [asked, told] = [...probe.current.children].map((p) => [...p.children] as HTMLElement[]);
    told[nth].style.minWidth = `${Math.max(asked[nth].offsetWidth, told[nth].offsetWidth)}px`;
    const foot = told.map((e) => e.offsetTop + e.offsetHeight);
    setCuts(foot.flatMap((y, i) => (i && y - foot[i - 1] > 20 ? [i] : [])));
  }, [cuts, nth]);
  useEffect(() => {
    const again = () => setCuts(undefined);
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  }, []);
  // It draws together round what was put in.
  const hold = () => {
    const k = keep.current;
    if (!k) return;
    k.style.minWidth = `${k.offsetWidth}px`;
    requestAnimationFrame(() => requestAnimationFrame(() => (k.style.minWidth = "0px")));
  };
  useLayoutEffect(() => {
    const p = keep.current?.parentElement;
    if (cuts && p && p.scrollWidth > p.clientWidth + 1) setCuts(null);
  }, [cuts, shown]);
  // From the drum into the box.
  function send(s: { key: Pane; hit: string }, tone: "ok" | "bad") {
    const r = box.current?.getBoundingClientRect(), d = flight.spot(s.key);
    if (r && s.hit) setFly({ n: (fly?.n ?? 0) + 1, kana: s.hit, tone, from: [d.x, d.y], to: [r.x + r.width / 2, r.y + r.height / 2] });
  }

  function press(k: Pane | null) {
    if (!k) {
      if (phaseNow.current === "right") hurry.current = true;
      return;
    }
    if (!up || goAt.current === Infinity) return;
    void flight.sound();
    const hit = rightShapes(ask, !card.tail).find((s) => s.key === k);
    if (hit && phaseNow.current !== "judge" && phaseNow.current !== "right") {
      learnt(hit.key);
      send(hit, "ok");
    }
    if (phaseNow.current === "ask") {
      ear.current?.close();
      setMic("off");
      flight.hush(false);
      flight.loud = 0;
      if (hit) return finish(hit, helped.current ? null : Math.max(200, performance.now() - goAt.current));
      if (isOther(k)) return word ? flight.again(k) : other(k);
      const made = playKey(v, ask.tail, k);
      send(made, "bad");
      return miss({ key: k, shape: made });
    }
    if (phaseNow.current === "slip" || phaseNow.current === "again") {
      if (!hit && phaseNow.current === "again" && !isOther(k)) {
        const made = playKey(v, ask.tail, k);
        send(made, "bad");
        return miss({ key: k, shape: made });
      }
      if (!hit) return flight.again(k);
      // Set right by hand. It comes back in a few cards to be done for real.
      hold();
      to("right");
      setShown(hit);
      void through(hit.key, { grade: "ok", fixed: true });
    }
  }
  useEffect(() => {
    hand.current = press;
    return () => {
      hand.current = null;
    };
  });

  function giveUp() {
    if (!word) {
      goAt.current = performance.now();
      return setWord(true);
    }
    ear.current?.close();
    setMic("off");
    flight.hush(false);
    flight.loud = 0;
    miss(null);
  }

  const chip = card.tail && askedTag(ask), soon = phase === "right" && !flown, open = phase === "ask" || phase === "again";
  const done = phase === "right" || phase === "judge", stop = ask.after.match(/^[、。，！？!?…」』）]+/)?.[0] ?? "", line = `kg-ja fw-line${spoken(ask).length > 17 ? " long" : ""}`;
  return (
    <>
      <div ref={sheet} className={`fw-card ask${away ? " away" : ""}${up ? "" : " yet"}`}>
        <div className={`fw-fuse${run && phase === "ask" && !calm ? " run" : ""}`}><i /></div>
        <p className="fw-zh" lang="zh-Hans">{ask.zh}</p>
        {cuts === undefined && (
          <div className="fw-probe" ref={probe} aria-hidden>
            {[<Word key="ask" v={v} tail={ask.tail} known={word} given={card.tail} />, <Word key="told" v={v} tail={ask.tail} s={best} look="good" />].map((w) => (
              <p key={w.key} className={line}><Tiles src={ask.before} /><span className="fw-keep">{w}{stop}</span><Tiles src={ask.after.slice(stop.length)} /></p>
            ))}
          </div>
        )}
        <p className={`${line}${cuts ? " cut" : ""}`} lang="ja">
          <Tiles src={ask.before} cuts={cuts} />
          {cuts?.includes(nth) && <br />}
          {/* A line never begins with a comma. */}
          <span className="fw-keep" ref={keep}>
          {shown ? (
            <Word v={v} tail={ask.tail} s={shown} look={phase === "judge" ? "ink" : "good"} late={!!fly && phase === "right"} set={flown} box={box} />
          ) : phase === "slip" && slip && !slip.shape ? (
            <span className="fw-form bad">{slip.kana || "…"}</span>
          ) : phase === "slip" ? (
            <Word v={v} tail={ask.tail} s={slip?.shape ?? shape(v, ask.tail)} look={slip?.shape ? "bad" : "wait"} late={!!fly} box={box} />
          ) : (
            <Word v={v} tail={ask.tail} known={word} given={card.tail} fresh={word && !card.word} ghost={ghost && up && !word} box={box} />
          )}
          {stop}
          </span>
          <Tiles src={ask.after.slice(stop.length)} at={nth + 1} cuts={cuts} />
        </p>
        <div className={`fw-under${(open || soon) && !chip ? " none" : ""}`}>
          {(open || soon) && chip && <span className="fw-chip tail" lang="zh-Hans">{chip}</span>}
          {phase === "slip" && (slip?.shape || !slip ? <Turn v={v} tail={ask.tail} was={slip && !isOther(slip.key!) ? (slip.key as Key | null) : null} /> : <p className="fw-why" lang="zh-Hans">{v.id}：{v.zh}</p>)}
          {done && !soon && (
            <div className="fw-time">
              {phase === "right" && !slip && <em><Tick /></em>}
              {ms !== null && (whole ?? ms) >= 100 && !slip && <><b>{secs(whole ?? ms)}</b> 秒</>}
              {!word && <span className="fw-was" lang="ja"><Tiles src={v.src} /></span>}
              {phase === "right" && !card.word && <small lang="zh-Hans">{v.zh}</small>}
            </div>
          )}
        </div>
        {phase === "right" && flown && isFast(ms === null ? null : whole ?? ms) && !slip && !(word && !card.word) && <span className="fw-seal" lang="ja">瞬</span>}
      </div>
      {fly && (
        <span key={fly.n} className={`fw-fly ${fly.tone}`} lang="ja" style={{ "--x": `${fly.from[0]}px`, "--y": `${fly.from[1]}px`, "--tx": `${fly.to[0]}px`, "--ty": `${fly.to[1]}px` } as React.CSSProperties} aria-hidden>{fly.kana}</span>
      )}
      {phase === "ask" && up && guide !== null && <Finger flight={flight} at={best.key} after={guide} onLead={() => { helped.current = true; return flight.stairs(best.key); }} />}
      {phase === "slip" && <Finger key="slip" flight={flight} at={best.key} after={slip ? (taught.n < 6 ? 2.6 : 5) : 0.7} />}
      <div className="fw-low">
        {phase === "judge" && <span className="fw-dots" role="status" aria-label="正在听"><i /><i /><i /></span>}
        {phase === "ask" && unheard > 0 && mic !== "voice" && <small className="fw-note">没听清</small>}
        {phase === "ask" && voice && (
          <button ref={orb} className={`fw-orb ${mic}`} aria-label={mic === "live" ? "请说" : mic === "voice" ? "在听" : "打开麦克风"} onClick={reopen}>
            <i /><i /><Mic />
          </button>
        )}
        {open && up && <button className="fw-text" onClick={giveUp}>想不出</button>}
        {phase === "slip" && voice && slip?.kana !== undefined && (
          <button className="fw-text" onClick={() => { onRedo(); setSlip(null); finish(best, took.current); }}>我说对了</button>
        )}
      </div>
    </>
  );
}

const Mic = () => (
  <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
  </svg>
);
