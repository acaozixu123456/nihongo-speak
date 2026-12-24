"use client";

import { useEffect, useRef, useState } from "react";
import { play as playKey, rightShapes, spoken, tailLabel, whyWrong, FINE_MS, type Key, type Shape } from "@/lib/verbs-model";
import { hearVerb, isFast, readMs, sayAsk, type Play, type Result } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz, verdict } from "@/lib/client/fx";
import { progress as soundAt } from "@/lib/client/player";
import type { Flight, Grade } from "@/lib/world/flight";
import { seedOf } from "@/lib/world/washi";
import { Tick } from "@/components/kintsugi/Signs";
import { Form, Label, Tiles, Why, labelsOf, secs } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const gradeOf = (ms: number | null): Grade => (isFast(ms) ? "fast" : ms !== null && ms <= FINE_MS ? "fine" : "ok");
export type Hand = { current: ((k: Key) => void) | null }; // what a finger on a drum does just now

type Slip = { shape?: Shape; kana?: string; key: Key | null };
type Phase = "ask" | "judge" | "slip" | "right";

// One rack of drums: a sentence with its verb missing. Answered by touching the drum, or aloud: then the voice's
// first moment is what is timed, and the crane goes once it has been judged.
export default function Ask({ card, voice, flight, hand, onResult, onNext, onNoMic, onRedo }: {
  card: Play;
  voice: boolean;
  flight: Flight;
  hand: Hand;
  onResult: (r: Result, key: Key) => void;
  onNext: () => void;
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
  const goAt = useRef(0);
  const took = useRef<number | null>(null);
  const gone = useRef(false);
  const orb = useRef<HTMLButtonElement>(null);
  const ear = useRef<Ear | null>(null);
  const phaseNow = useRef<Phase>("ask");
  const cb = useRef({ onResult, onNext, onNoMic });
  cb.current = { onResult, onNext, onNoMic };
  const to = (p: Phase) => {
    phaseNow.current = p;
    setPhase(p);
  };
  const best = rightShapes(ask, false)[0];
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sheet.current!;
    flight.sheet = el.offsetTop + el.offsetHeight;
  });
  // The drums keep their secret until the word is out; when it is to be said, all of them are blank.
  const mute = voice && phase === "ask";

  useEffect(() => {
    gone.current = false;
    flight.ask(labelsOf(word ? v : null), { blank: voice });
    const read = readMs(card);
    goAt.current = performance.now() + read;
    const t = setTimeout(() => setRun(true), read);
    return () => {
      gone.current = true;
      clearTimeout(t);
      flight.hush(false);
      flight.weigh(false);
      flight.loud = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    flight.label(labelsOf(word || phase !== "ask" ? v : null), mute);
  }, [flight, v, word, phase, mute]);

  useEffect(() => {
    if (!voice) return;
    setMic("opening");
    flight.hush(true);
    // About eight sounds a second.
    const say = playKey(v, ask.tail, best.key).kana.length / 8;
    const e = new Ear(say, {
      live: () => {
        // The mic taking its time to open isn't the speaker being slow.
        goAt.current = Math.max(goAt.current, performance.now());
        setMic("live");
      },
      start: (at) => {
        took.current = Math.max(200, at - goAt.current);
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

  // Through the drum; then the sentence is held up, read out, and folds itself into one more crane.
  async function through(key: Key, o: { grade: Grade; fixed?: boolean }, said?: Promise<void>) {
    const text = spoken(ask), secsOf = said ? 2.3 : Math.min(5, 1 + text.length / 6.5);
    const t = flight.right(key, { ...o, secs: secsOf });
    await wait(t * 1000 + 70);
    if (gone.current) return;
    flight.said(text, seedOf(v.id), secsOf);
    setTimeout(() => !gone.current && setAway(true), 1500);
    const t0 = performance.now();
    await (said ?? hearIt());
    await wait(Math.max(160, 2250 - (performance.now() - t0)));
    if (!gone.current) cb.current.onNext();
  }
  function finish(s: Shape, t: number | null, said?: Promise<void>) {
    if (t !== null) t = Math.round(t);
    to("right");
    setShown(s);
    setMs(t);
    verdict("right", true);
    buzz();
    const grade = word && !card.word ? "ok" : gradeOf(t);
    cb.current.onResult({ right: true, ms: t, gaveWord: word && !card.word }, s.key);
    void through(s.key, { grade }, said);
  }

  function miss(s: Slip | null, wrongWord = false) {
    to("slip");
    setSlip(s);
    setShown(null);
    setMs(null);
    // One drum to look at, where two would do.
    const good = rightShapes(ask, false).map((x) => x.key);
    flight.wrong(s?.key ?? null, v.cls === "1" && ask.form === "pot" ? good.filter((k) => k !== "e") : good);
    verdict("wrong", true);
    buzz(2);
    cb.current.onResult({ right: false, ms: null, wrongWord }, best.key);
  }

  function press(k: Key) {
    void flight.sound();
    const hit = rightShapes(ask, !card.tail).find((s) => s.key === k);
    if (phaseNow.current === "ask") {
      ear.current?.close();
      setMic("off");
      flight.hush(false);
      flight.loud = 0;
      if (hit) return finish(hit, Math.max(200, performance.now() - goAt.current));
      return miss({ key: k, shape: playKey(v, ask.tail, k) });
    }
    if (phaseNow.current === "slip") {
      if (!hit) return flight.again(k);
      // Set right by hand. It comes back in a few cards to be done for real.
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

  const done = phase === "right" || phase === "judge";
  return (
    <>
      <div ref={sheet} className={`fw-card ask${away ? " away" : ""}`} onClick={() => phase === "right" && away && cb.current.onNext()}>
        <div className={`fw-fuse${run && phase === "ask" ? " run" : ""}`}><i /></div>
        <p className="fw-zh" lang="zh-Hans">{ask.zh}</p>
        <p className={`kg-ja fw-line${spoken(ask).length > 17 ? " long" : ""}`} lang="ja">
          <Tiles src={ask.before} />
          <span className={`fw-gap${run && phase === "ask" ? " run" : ""}${shown || phase === "slip" ? " full" : ""}`}>
            {shown ? (
              <Form s={shown} tone={phase === "judge" ? "ink" : "ok"} />
            ) : phase === "slip" && slip ? (
              slip.shape ? <Form s={slip.shape} tone="bad" /> : <span className="fw-form bad">{slip.kana || "…"}</span>
            ) : null}
          </span>
          <Tiles src={ask.after} />
        </p>
        <div className="fw-under">
          {phase === "ask" && (
            <div className="fw-ask">
              {word && <span className="fw-chip" lang="ja"><Tiles src={v.src} /></span>}
              {word && card.tail && <i>＋</i>}
              {card.tail && <span className="fw-chip tail"><Label text={tailLabel(ask.tail)} /></span>}
            </div>
          )}
          {phase === "slip" && <p className="fw-why" lang="zh-Hans"><Why text={slip?.shape || !slip ? whyWrong(v, ask.tail, slip?.key ?? null) : `${v.id}：${v.zh}`} /></p>}
          {done && (
            <div className="fw-time">
              {phase === "right" && !slip && <em><Tick /></em>}
              {ms !== null && !slip && <><b>{secs(ms)}</b> 秒</>}
              {!word && <span className="fw-was" lang="ja"><Tiles src={v.src} /></span>}
              {phase === "right" && !card.word && <small lang="zh-Hans">{v.zh}</small>}
            </div>
          )}
        </div>
        {phase === "right" && isFast(ms) && !slip && !(word && !card.word) && <span className="fw-seal" lang="ja">瞬</span>}
      </div>
      <div className="fw-low">
        {phase === "judge" && <span className="fw-dots" role="status" aria-label="正在听"><i /><i /><i /></span>}
        {phase === "ask" && unheard > 0 && mic !== "voice" && <small className="fw-note">没听清</small>}
        {phase === "ask" && voice && (
          <button ref={orb} className={`fw-orb ${mic}`} aria-label={mic === "live" ? "请说" : mic === "voice" ? "在听" : "打开麦克风"} onClick={reopen}>
            <i /><i /><Mic />
          </button>
        )}
        {phase === "ask" && <button className="fw-text" onClick={giveUp}>想不出</button>}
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
