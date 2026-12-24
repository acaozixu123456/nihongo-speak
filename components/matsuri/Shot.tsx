"use client";

import { useEffect, useRef, useState } from "react";
import { play as playKey, rightShapes, spoken, tailLabel, whyWrong, FINE_MS, type Key, type Shape } from "@/lib/verbs-model";
import { hearVerb, isFast, readMs, sayAsk, type Play, type Result } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { renewAudio } from "@/lib/client/audio";
import { buzz, verdict } from "@/lib/client/fx";
import { progress as soundAt } from "@/lib/client/player";
import { Night, type Grade } from "@/lib/matsuri/night";
import { Tick } from "@/components/kintsugi/Signs";
import Cat, { type Mood } from "./Cat";
import Keys, { labelsOf, type Lit } from "./Keys";
import { Form, Label, Tiles, Why, secs } from "./bits";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const gradeOf = (ms: number | null): Grade => (isFast(ms) ? "fast" : ms !== null && ms <= FINE_MS ? "fine" : "ok");

type Slip = { shape?: Shape; kana?: string; key: Key | null };
type Phase = "ask" | "judge" | "slip" | "right";

// One shell to fire: a sentence with its verb missing. Answered by a key, or aloud: then the voice's first moment
// is what is timed, the shell climbs from the moment the voice stops, and bursts or fizzles once it is judged.
export default function Shot({ card, voice, night, small, charge, onResult, onNext, onNoMic, onRedo }: {
  card: Play;
  voice: boolean;
  night: Night;
  small?: boolean; // the sky's middle is taken: a smaller one to the side
  charge?: number; // the big ones of the last cards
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
  const [run, setRun] = useState(false); // the fuse is lit
  const [mic, setMic] = useState<"off" | "opening" | "live" | "voice">("off");
  const [unheard, setUnheard] = useState(0);
  const [turn, setTurn] = useState(0); // the mic opened once more
  const [shake, setShake] = useState<Key | null>(null);
  const [cat, setCat] = useState<Mood>("watch");
  const goAt = useRef(0);
  const took = useRef<number | null>(null);
  const gone = useRef(false);
  const orb = useRef<HTMLButtonElement>(null);
  const ear = useRef<Ear | null>(null);
  const shell = useRef<ReturnType<Night["climb"]> | null>(null);
  const phaseNow = useRef<Phase>("ask");
  const cb = useRef({ onResult, onNext, onNoMic });
  cb.current = { onResult, onNext, onNoMic };
  const to = (p: Phase) => {
    phaseNow.current = p;
    setPhase(p);
  };
  const best = rightShapes(ask, false)[0];

  useEffect(() => {
    gone.current = false;
    const read = readMs(card);
    goAt.current = performance.now() + read;
    const t = setTimeout(() => setRun(true), read);
    return () => {
      gone.current = true;
      clearTimeout(t);
      night.hush(false);
      shell.current?.drop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!voice) return;
    setMic("opening");
    night.hush(true);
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
      level: (x) => orb.current?.style.setProperty("--lv", String(x)),
      end: (wav) => {
        const from = Night.place(orb.current);
        setMic("off");
        night.hush(false);
        void judge(wav, from);
      },
      fail: () => {
        night.hush(false);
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
    void night.sound();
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

  async function judge(wav: Blob, from: { x: number; y: number }) {
    if (phaseNow.current !== "ask" || gone.current) return;
    to("judge");
    setShown(best);
    setMs(took.current);
    setCat("listen");
    shell.current = night.climb(from);
    const heard = hearVerb(card, wav).catch(() => null);
    const said = hearIt();
    const h = await Promise.race([heard, said.then(() => wait(4500)).then(() => null)]);
    if (gone.current) return;
    if (!h || h.none) {
      // Nothing to go by: said again, nothing counted. The second time it is let go.
      shell.current?.drop();
      await said;
      if (gone.current) return;
      if (unheard >= 1) return cb.current.onNext();
      setShown(null);
      setMs(null);
      setCat("watch");
      took.current = null;
      goAt.current = performance.now();
      to("ask");
      setUnheard((n) => n + 1);
      setTurn((n) => n + 1);
      return;
    }
    if (h.ok) return finish(best, took.current, null, said);
    miss({ key: h.key as Key | null, kana: h.kana, shape: h.key ? playKey(v, ask.tail, h.key as Key) : undefined }, null, !!h.other);
  }

  // Up it goes. el: the key it is fired from; without one, the shell already climbing.
  async function finish(s: Shape, t: number | null, el: Element | null, said?: Promise<void>) {
    if (t !== null) t = Math.round(t);
    to("right");
    setShown(s);
    setMs(t);
    verdict("right", true);
    buzz();
    const grade = word && !card.word ? "ok" : gradeOf(t);
    cb.current.onResult({ right: true, ms: t, gaveWord: word && !card.word }, s.key);
    const secsTo = el || !shell.current ? night.fire(s.key, Night.place(el ?? document.querySelector(`.hk.k-${s.key}`)), { grade, small, charge }) : shell.current.burst(s.key, { grade, small, charge });
    setTimeout(() => !gone.current && setCat(grade === "fast" || charge ? "wow" : "joy"), secsTo * 1000);
    if (said) {
      await said;
      await wait(420);
    } else {
      await wait(secsTo * 1000 + 160);
      if (!gone.current) await hearIt();
      await wait(170);
    }
    if (!gone.current) cb.current.onNext();
  }

  function miss(s: Slip | null, el: Element | null, wrongWord = false) {
    to("slip");
    setSlip(s);
    setShown(null);
    setMs(null);
    setCat("sad");
    if (shell.current) shell.current.fizzle();
    else if (s) night.fizzle(Night.place(el));
    else night.fizzle({ x: 0.5, y: 0.3 }, false);
    verdict("wrong", true);
    buzz(2);
    cb.current.onResult({ right: false, ms: null, wrongWord }, best.key);
  }

  function press(k: Key, el: HTMLElement) {
    void night.sound();
    const rights = rightShapes(ask, !card.tail);
    const hit = rights.find((s) => s.key === k);
    if (phaseNow.current === "ask") {
      ear.current?.close();
      setMic("off");
      night.hush(false);
      if (hit) return void finish(hit, Math.max(200, performance.now() - goAt.current), el);
      return miss({ key: k, shape: playKey(v, ask.tail, k) }, el);
    }
    if (phaseNow.current === "slip") {
      if (!hit) {
        setShake(k);
        setTimeout(() => setShake(null), 300);
        return night.band?.fx("thud", 0.5);
      }
      // Set right: the hand fires it, the ear hears it. It comes back in a few cards to be done for real.
      to("right");
      setShown(hit);
      setCat("watch");
      const t = night.fire(hit.key, Night.place(el), { grade: "ok", fixed: true, small });
      void (async () => {
        await wait(t * 1000 + 120);
        if (!gone.current) await hearIt();
        await wait(220);
        if (!gone.current) cb.current.onNext();
      })();
    }
  }

  function giveUp() {
    if (!word) {
      goAt.current = performance.now();
      return setWord(true);
    }
    ear.current?.close();
    setMic("off");
    night.hush(false);
    miss(null, null);
  }

  const lit: Lit = {};
  if (phase === "slip") {
    if (slip?.key) lit[slip.key] = "bad";
    for (const s of rightShapes(ask, false)) lit[s.key] = "hint";
    if (v.cls === "1" && ask.form === "pot") delete lit.e; // one key to look at
  }
  if (shown && phase === "right") lit[shown.key] = "good";
  if (shown && phase === "judge") lit[shown.key] = "hint";
  if (shake) lit[shake] = "bad";
  // Keys keep their secret until the word is out.
  const labels = labelsOf(word || phase !== "ask" ? v : null);
  const done = phase === "right" || phase === "judge";

  return (
    <>
      {phase === "ask" && voice && (
        <button ref={orb} className={`hn-orb ${mic}`} aria-label={mic === "live" ? "请说" : mic === "voice" ? "在听" : "打开麦克风"} onClick={reopen}>
          <i /><i /><Mic />
        </button>
      )}
      <div className="hn-card" onClick={() => phase === "right" && cb.current.onNext()}>
        <Cat mood={cat} spb={night.band?.spb} />
        <div className={`hn-fuse${run && phase === "ask" ? " run" : ""}${phase !== "ask" ? " out" : ""}`}><i /></div>
        <p className="hn-zh" lang="zh-Hans">{ask.zh}</p>
        <p className={`kg-ja hn-line${spoken(ask).length > 17 ? " long" : ""}`} lang="ja">
          <Tiles src={ask.before} />
          <span className={`hn-gap${run && phase === "ask" ? " run" : ""}${shown || phase === "slip" ? " full" : ""}`}>
            {shown ? (
              <Form s={shown} tone={phase === "judge" ? "ink" : "ok"} />
            ) : phase === "slip" && slip ? (
              slip.shape ? <Form s={slip.shape} tone="bad" /> : <span className="hn-form bad">{slip.kana || "…"}</span>
            ) : null}
          </span>
          <Tiles src={ask.after} />
        </p>
        <div className="hn-under">
          {phase === "ask" && (
            <div className="hn-ask">
              {word && <span className="hn-chip" lang="ja"><Tiles src={v.src} /></span>}
              {word && card.tail && <i>＋</i>}
              {card.tail && <span className="hn-chip tail"><Label text={tailLabel(ask.tail)} /></span>}
            </div>
          )}
          {phase === "slip" && <p className="hn-why" lang="zh-Hans"><Why text={slip?.shape || !slip ? whyWrong(v, ask.tail, slip?.key ?? null) : `${v.id}：${v.zh}`} /></p>}
          {done && (
            <div className="hn-time">
              {phase === "right" && !slip && <em><Tick /></em>}
              {ms !== null && !slip && <><b>{secs(ms)}</b> 秒</>}
              {!word && <span className="hn-was" lang="ja"><Tiles src={v.src} /></span>}
              {phase === "right" && !card.word && <small lang="zh-Hans">{v.zh}</small>}
            </div>
          )}
        </div>
        {phase === "right" && isFast(ms) && !slip && !(word && !card.word) && <span className="hn-seal" lang="ja">瞬</span>}
      </div>
      <div className="hn-act">
        {phase === "judge" && <span className="hn-dots" role="status" aria-label="正在听"><i /><i /><i /></span>}
        {phase === "ask" && unheard > 0 && mic !== "voice" && <small className="hn-note">没听清</small>}
        {phase === "ask" && <button className="hn-text" onClick={giveUp}>想不出</button>}
        {phase === "slip" && voice && slip?.kana !== undefined && (
          <button className="hn-text" onClick={() => { onRedo(); shell.current = null; setSlip(null); void finish(best, took.current, null); }}>我说对了</button>
        )}
      </div>
      <Keys labels={labels} lit={lit} press={press} bare={voice && phase === "ask"} />
    </>
  );
}

const Mic = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
  </svg>
);
