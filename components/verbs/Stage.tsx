"use client";

import { useEffect, useRef, useState } from "react";
import { rich, type Src } from "@/lib/kintsugi-model";
import { KEYS, play as playKey, rightKey, rightShapes, shape, spoken, tailLabel, whyWrong, type Key, type Shape } from "@/lib/verbs-model";
import { hearVerb, isFast, readMs, sayAsk, type Play, type Result } from "@/lib/client/verbs";
import { Ear } from "@/lib/client/verbs-ear";
import { playPart, thud, type TuneNote } from "@/lib/client/verbs-tunes";
import { renewAudio } from "@/lib/client/audio";
import { buzz, verdict } from "@/lib/client/fx";
import { progress as soundAt } from "@/lib/client/player";
import { Bits } from "@/components/kintsugi/Ja";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import Piano, { labelsOf, type Lit } from "./Piano";

export const Tiles = ({ src }: { src: Src }) => (
  <>{rich(src).map((t, i) => <span key={i} className="kg-t"><Bits tile={t} /></span>)}</>
);
export const secs = (ms: number) => (ms / 1000).toFixed(1);
export const Bolt = () => (
  <svg className="vb-bolt" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden><path d="M13.6 1.8L4.6 13.4h6L9.4 22.2l9.9-12.4h-6.6z" /></svg>
);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// What came out, with the kana the key gave standing out: 飲 ま ない.
function Form({ s, tone }: { s: Shape; tone: "ok" | "bad" | "ink" }) {
  // 来る keeps its kanji whatever the key, so all of it is marked.
  const whole = !s.hit || s.src.startsWith("来");
  const cut = whole ? 0 : s.src.length - s.tail.length - s.hit.length;
  return (
    <span className={`vb-form ${tone}`}>
      {whole ? <Tiles src={s.src} /> : <><Tiles src={s.src.slice(0, cut)} /><b>{s.hit}</b>{s.tail}</>}
    </span>
  );
}

type Slip = { shape?: Shape; kana?: string; key: Key | null };
type Phase = "ask" | "judge" | "slip" | "right";

// One thing to say. Answered by a key, or aloud: then the voice's first moment is what is timed, the right
// form is shown and heard the moment the voice stops, and whether it was right follows a second or so later.
export default function Stage({ card, voice, notes, onResult, onNext, onNoMic, onRedo }: {
  card: Play;
  voice: boolean;
  notes: TuneNote[];
  onResult: (r: Result) => void;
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
  const [run, setRun] = useState(false); // the clock is on
  const [mic, setMic] = useState<"off" | "opening" | "live" | "voice">("off");
  const [unheard, setUnheard] = useState(0);
  const [turn, setTurn] = useState(0); // the mic opened once more
  const [shake, setShake] = useState<Key | null>(null);
  const goAt = useRef(0);
  const took = useRef<number | null>(null);
  const gone = useRef(false);
  const ring = useRef<HTMLButtonElement>(null);
  const ear = useRef<Ear | null>(null);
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!voice) return;
    setMic("opening");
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
      level: (x) => ring.current?.style.setProperty("--lv", String(x)),
      end: (wav) => {
        setMic("off");
        void judge(wav);
      },
      fail: () => cb.current.onNoMic(),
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
    const heard = hearVerb(card, wav).catch(() => null);
    const said = hearIt();
    const h = await Promise.race([heard, said.then(() => wait(4500)).then(() => null)]);
    if (gone.current) return;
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

  async function finish(s: Shape, t: number | null, said?: Promise<void>) {
    if (t !== null) t = Math.round(t);
    to("right");
    setShown(s);
    setMs(t);
    verdict("right", true);
    buzz();
    cb.current.onResult({ right: true, ms: t, gaveWord: word && !card.word });
    if (said) {
      // The voice first, then its notes, so neither covers the other.
      await said;
      if (!gone.current) playPart(notes);
      await wait(480);
    } else {
      playPart(notes);
      await wait(330);
      if (!gone.current) await hearIt();
      await wait(200);
    }
    if (!gone.current) cb.current.onNext();
  }

  function miss(s: Slip | null, wrongWord = false) {
    to("slip");
    setSlip(s);
    setShown(null);
    setMs(null);
    if (s) thud();
    verdict("wrong", true);
    buzz(2);
    cb.current.onResult({ right: false, ms: null, wrongWord });
  }

  function press(k: Key) {
    const rights = rightShapes(ask, !card.tail);
    const hit = rights.find((s) => s.key === k);
    if (phaseNow.current === "ask") {
      ear.current?.close();
      setMic("off");
      if (hit) return void finish(hit, Math.max(200, performance.now() - goAt.current));
      return miss({ key: k, shape: playKey(v, ask.tail, k) });
    }
    if (phaseNow.current === "slip") {
      if (!hit) {
        setShake(k);
        setTimeout(() => setShake(null), 300);
        return thud();
      }
      // Set right: the hand plays it, the ear hears it. It comes back in a few cards to be done for real.
      to("right");
      setShown(hit);
      playPart(notes.slice(0, 1));
      void (async () => {
        await wait(250);
        if (!gone.current) await hearIt();
        await wait(250);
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
    miss(null);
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
      <div className="vb-mid" onClick={() => phase === "right" && cb.current.onNext()}>
        <p className="vb-zh" lang="zh-Hans">{ask.zh}</p>
        <p className={`kg-ja vb-line${spoken(ask).length > 17 ? " long" : ""}`} lang="ja">
          <Tiles src={ask.before} />
          <span className={`vb-gap${run && phase === "ask" ? " run" : ""}${shown || phase === "slip" ? " full" : ""}`}>
            {shown ? (
              <Form s={shown} tone={phase === "judge" ? "ink" : "ok"} />
            ) : phase === "slip" && slip ? (
              slip.shape ? <Form s={slip.shape} tone="bad" /> : <span className="vb-form bad">{slip.kana || "…"}</span>
            ) : null}
          </span>
          <Tiles src={ask.after} />
        </p>
        <div className="vb-under">
          {phase === "ask" && (
            <div className="vb-ask">
              {word && <span className="vb-chip" lang="ja"><Tiles src={v.src} /></span>}
              {word && card.tail && <i>＋</i>}
              {card.tail && <span className="vb-chip tail"><Label text={tailLabel(ask.tail)} /></span>}
            </div>
          )}
          {phase === "slip" && <p className="vb-why" lang="zh-Hans"><Why text={slip?.shape || !slip ? whyWrong(v, ask.tail, slip?.key ?? null) : `${v.id}：${v.zh}`} /></p>}
          {done && (
            <div className={`vb-time${phase === "right" && isFast(ms) && !slip ? " fast" : ""}`}>
              {phase === "right" && !slip && <em><Tick /></em>}
              {ms !== null && !slip && <>{isFast(ms) && phase === "right" && <Bolt />}<b>{secs(ms)}</b> 秒</>}
              {!word && <span className="vb-was" lang="ja"><Tiles src={v.src} /></span>}
              {phase === "right" && !card.word && <small lang="zh-Hans">{v.zh}</small>}
            </div>
          )}
        </div>
      </div>
      <div className="vb-foot">
        <div className="vb-act">
          {phase === "ask" && voice && (
            <button ref={ring} className={`vb-ear ${mic}`} aria-label={mic === "live" ? "请说" : mic === "voice" ? "在听" : "打开麦克风"} onClick={reopen}><Mic /></button>
          )}
          {phase === "judge" && <span className="vb-dots" role="status" aria-label="正在听"><i /><i /><i /></span>}
          {phase === "ask" && unheard > 0 && mic !== "voice" && <small className="vb-note">没听清</small>}
          {phase === "ask" && <button className="vb-text" onClick={giveUp}>想不出</button>}
          {phase === "slip" && voice && slip?.kana !== undefined && (
            <button className="vb-text" onClick={() => { onRedo(); void finish(best, took.current); setSlip(null); }}>我说对了</button>
          )}
        </div>
        <Piano labels={labels} lit={lit} press={press} bare={voice && phase === "ask"} />
      </div>
    </>
  );
}

const Label = ({ text }: { text: string }) => {
  const [a, b] = text.split(" ");
  return b ? <><small lang="zh-Hans">{a}</small> <span lang="ja">{b}</span></> : <span lang={/〜/.test(a) ? "ja" : "zh-Hans"}>{a}</span>;
};
// The kana in 「」 is what to look at, in 『』 what goes.
export const Why = ({ text }: { text: string }) => (
  <>{text.split(/(「.+?」|『.+?』)/).map((t, i) => (t.startsWith("「") ? <b key={i} lang="ja">{t.slice(1, -1)}</b> : t.startsWith("『") ? <s key={i} lang="ja">{t.slice(1, -1)}</s> : <span key={i}>{t}</span>))}</>
);
const Mic = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
    <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
  </svg>
);

// ---- How an ending goes, once before it is drilled ----
export function RuleRows({ rows, onHear }: { rows: { v: Play["ask"]["v"]; tail: string; ms?: number | null }[]; onHear?: (s: string) => void }) {
  return (
    <div className="vb-rows">
      {rows.map(({ v, tail, ms }) => {
        const s = shape(v, tail);
        return (
          <button key={v.id} type="button" onClick={() => onHear?.(s.ja)} disabled={!onHear}>
            <span className="kg-ja from" lang="ja"><Tiles src={v.src} /></span>
            <i>→</i>
            <span className="kg-ja" lang="ja"><Form s={s} tone="ok" /></span>
            {ms !== undefined && <small className={ms && isFast(ms) ? "fast" : ""}>{ms ? `${secs(ms)} 秒` : ""}</small>}
          </button>
        );
      })}
    </div>
  );
}
// The keys an ending is on, leaving する and 来る out: they go their own way.
export const keysOf = (rows: { v: Play["ask"]["v"]; tail: string }[], form: Play["ask"]["form"]): Lit =>
  Object.fromEntries(KEYS.filter((k) => rows.some((r) => "51".includes(r.v.cls) && rightKey(r.v, form) === k)).map((k) => [k, "good" as const]));
