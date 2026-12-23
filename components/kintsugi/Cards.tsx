"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ROOT, type Pair } from "@/content/kintsugi-roots";
import { answerOf, bareJa, marksOf, plain, promptOf, rich, type Item, type RootId, type Say } from "@/lib/kintsugi-model";
import { askJudge, askStudent, builtRight, quick, shuffle, type Card, type Judged, type Student } from "@/lib/client/kintsugi";
import { buzz, sfx, verdict } from "@/lib/client/fx";
import { play, preload, ttsUrl, unlock } from "@/lib/client/player";
import { recordSpeech, wavSeconds } from "@/lib/client/progress";
import { transcribe } from "@/lib/client/recorder";
import HoldButton, { type MicPhase } from "@/components/HoldButton";
import Info from "@/components/Info";
import Fig from "./Fig";
import Ja, { Bits } from "./Ja";
import { Cross, Ring, Tick } from "./Signs";
import Vessel from "./Vessel";

const VOICE = "ja-JP-Nanami:DragonHDLatestNeural|ja-JP-NanamiNeural";
export const hear = (src: string) => play(ttsUrl(plain(answerOf(src)), VOICE)).catch(() => {});
export const warm = (srcs: string[]) => preload(srcs.map((s) => ttsUrl(plain(answerOf(s)), VOICE)));

// right: how the card went. produced: a sentence was made, which is what moves a crack towards gold.
export type Outcome = { right: boolean; produced?: boolean };
// The vessel the card's mistake is a crack in: which crack, and how mended before and after this card.
export type Piece = { root: RootId; levels: number[]; from: number[]; focus: number };
type P<K extends Card["k"]> = { card: Extract<Card, { k: K }>; item: Item; piece?: Piece; silent: boolean; done: (o: Outcome) => void; next: () => void };

const Next = ({ onClick, label = "下一个" }: { onClick: () => void; label?: string }) => (
  <button className="kg-go" onClick={onClick}>{label}</button>
);
const Mark = ({ ok, half }: { ok: boolean; half?: boolean }) => (
  <div className={`kg-mark ${ok ? (half ? "half" : "ok") : "bad"}`} aria-label={ok ? "对" : "错"}>
    {ok ? <Tick /> : <Cross />}
  </div>
);
// The crack being worked on, and the verdict stamped on it once there is one.
const Mend = ({ piece, res }: { piece?: Piece; res: Shown | null }) =>
  piece ? (
    <div className="kg-mend">
      <Vessel kind={ROOT[piece.root].vessel} glaze={ROOT[piece.root].glaze} levels={piece.levels} from={piece.from} focus={piece.focus} size={164} />
      {res && <Mark ok={res.ok} half={res.half} />}
    </div>
  ) : (
    res && <Mark ok={res.ok} half={res.half} />
  );
// The sentence someone said just before, small, above the learner's.
const Before = ({ src }: { src: string }) => {
  const p = promptOf(src);
  return p ? <Ja src={p} className="kg-before" /> : null;
};

// For a real "no idea": better than being made to guess. It counts as a miss and shows the right one.
const UNSURE = "?";
const Unsure = ({ onPick }: { onPick: (s: string) => void }) => (
  <div className="kg-alt"><button onClick={() => onPick(UNSURE)}>不确定</button></div>
);
// Choices, one of them right. The right one is always shown in green once something is picked.
// also: what each one goes with, shown under it from then on.
function Choices({ list, right, picked, onPick, ja, also }: { list: string[]; right: string; picked: string | null; onPick: (s: string) => void; ja?: boolean; also?: Record<string, string> }) {
  return (
    <div className="kg-choices">
      {list.map((s) => (
        <button
          key={s}
          className={`kg-choice${picked ? (s === right ? " ok" : s === picked ? " bad" : also ? "" : " off") : ""}`}
          disabled={!!picked}
          onClick={() => onPick(s)}
        >
          {picked && s === right && <i><Tick /></i>}
          {picked && s === picked && s !== right && <i><Cross /></i>}
          {ja ? <Ja src={s} tone={picked ? "ok" : undefined} /> : <span lang="zh-Hans">{s}</span>}
          {picked && also && (ja ? <span className="kg-zh" lang="zh-Hans">{also[s]}</span> : <Ja src={also[s]} tone="ok" />)}
        </button>
      ))}
    </div>
  );
}

// ---- 对方听到的 ----
export function Heard({ item, done, next }: P<"heard">) {
  const list = useMemo(() => shuffle(item.heard!), [item]);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => void hear(item.said), [item]);
  function pick(s: string) {
    unlock();
    const right = s === item.heard![0];
    verdict(right ? "right" : "wrong", s === UNSURE, false);
    setPicked(s);
    done({ right });
  }
  return (
    <>
      <div className="kg-mid">
        <h2 className="kg-q">你这么说，对方听到的是？</h2>
        <div className="kg-bubble">
          <Before src={item.said} />
          <Ja src={answerOf(item.said)} className="big" onClick={() => hear(item.said)} />
        </div>
        <Choices list={list} right={item.heard![0]} picked={picked} onPick={pick} />
      </div>
      <div className="kg-dock">{picked ? <Next onClick={next} /> : <Unsure onPick={pick} />}</div>
    </>
  );
}

// ---- 抓错, then repair ----
export function Catch({ item, done, next }: P<"catch">) {
  const src = answerOf(item.said);
  const tiles = rich(src);
  const [found, setFound] = useState(false);
  const [miss, setMiss] = useState<number[]>([]);
  const [tried, setTried] = useState<string[]>([]);
  const [fixed, setFixed] = useState(false);
  const opts = useMemo(() => shuffle(item.opts), [item]);
  const clean = useRef(true);

  function tap(i: number) {
    if (found) return;
    unlock();
    if (tiles[i].on) {
      sfx("pair");
      buzz();
      setFound(true);
    } else {
      clean.current = false;
      sfx("tap");
      setMiss((m) => [...m, i]);
    }
  }
  function choose(o: string) {
    if (bareJa(o) === bareJa(item.opts[0])) {
      verdict("right", !clean.current, false);
      setFixed(true);
      done({ right: clean.current });
      setTimeout(() => hear(item.right), 350);
    } else {
      clean.current = false;
      verdict("wrong", false, false);
      setTried((t) => [...t, o]);
    }
  }
  return (
    <>
      <div className="kg-mid">
        <h2 className="kg-q">{fixed ? " " : found ? "换成哪个？" : "哪里不对？"}</h2>
        <div className="kg-center"><Before src={item.said} /></div>
        {fixed ? (
          <div className="kg-fixed">
            <Ja src={answerOf(item.said)} tone="bad" className="was" />
            <Ja src={answerOf(item.right)} tone="ok" className="big" onClick={() => hear(item.right)} />
            <p className="kg-zh" lang="zh-Hans">{item.zh}</p>
            <p className="kg-why" lang="zh-Hans">{item.why}</p>
          </div>
        ) : (
          <>
            <div className="kg-ja big kg-taps">
              {tiles.map((t, i) => (
                <button key={i} className={`kg-tap${found && t.on ? " hit" : ""}${miss.includes(i) ? " no" : ""}${!found && miss.length > 1 && t.on ? " hint" : ""}`} onClick={() => tap(i)} disabled={found}>
                  <Bits tile={t} tone={found ? "bad" : undefined} />
                </button>
              ))}
            </div>
            <p className="kg-zh" lang="zh-Hans">{item.zh}</p>
          </>
        )}
      </div>
      <div className="kg-dock">
        {fixed ? (
          <Next onClick={next} />
        ) : (
          found && (
            <div className="kg-chips">
              {opts.map((o) => (
                <button key={o} className={`kg-chip${tried.includes(o) ? " no" : ""}`} disabled={tried.includes(o)} onClick={() => choose(o)}>{o}</button>
              ))}
            </div>
          )
        )}
      </div>
    </>
  );
}

// ---- 共同的原因, then the image behind it ----
export function Same({ card, items, done, next }: Omit<P<"same">, "item"> & { items: Item[] }) {
  const root = ROOT[card.root];
  const list = useMemo(() => shuffle([root.cause, ...root.not]), [root]);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  function pick(s: string) {
    const right = s === root.cause;
    verdict(right ? "right" : "wrong", s === UNSURE, false);
    setPicked(s);
    done({ right });
  }
  if (open) return <Core root={card.root} next={next} />;
  return (
    <>
      <div className="kg-mid">
        <h2 className="kg-q">{items.length > 1 ? "共同的原因是？" : "错的原因是？"}</h2>
        <div className="kg-rows">
          {items.map((it) => (
            <div key={it.id} className="kg-row">
              <Ja src={answerOf(it.said)} tone="bad" />
              <Ja src={answerOf(it.right)} tone="ok" />
            </div>
          ))}
        </div>
        <Choices list={list} right={root.cause} picked={picked} onPick={pick} />
      </div>
      <div className="kg-dock">{picked ? <Next onClick={() => setOpen(true)} /> : <Unsure onPick={pick} />}</div>
    </>
  );
}

export function Core({ root, next }: { root: RootId; next?: () => void }) {
  const r = ROOT[root];
  return (
    <>
      <div className="kg-mid kg-core">
        <Fig kind={r.fig} />
        <p className="kg-coreline" lang="zh-Hans">
          {r.core}
          <Info>{r.more}</Info>
        </p>
      </div>
      {next && <div className="kg-dock"><Next onClick={next} /></div>}
    </>
  );
}

// ---- どっち: both right, one fits ----
export function PairCard({ card, done, next }: Omit<P<"pair">, "item">) {
  const p: Pair = ROOT[card.root].pairs[card.i];
  const [want, wantZh] = card.b ? [p.b, p.bZh] : [p.a, p.aZh];
  const [picked, setPicked] = useState<string | null>(null);
  const list = useMemo(() => shuffle([p.a, p.b]), [p]);
  const zhs = useMemo(() => shuffle([p.aZh, p.bZh]), [p]);
  const toZh = card.ear || card.flip;
  useEffect(() => {
    if (toZh) void hear(want);
  }, [toZh, want]);
  function pick(s: string) {
    unlock();
    const right = s === (toZh ? wantZh : want);
    verdict(right ? "right" : "wrong", s === UNSURE, false);
    setPicked(s);
    done({ right });
    if (!toZh) setTimeout(() => hear(want), 350);
  }
  return (
    <>
      <div className="kg-mid">
        {toZh ? (
          <>
            <h2 className="kg-q">{card.ear ? "你听到的是？" : "这句的意思是？"}</h2>
            {card.ear && !picked ? (
              <button className="kg-ear" aria-label="再听一次" onClick={() => hear(want)}><svg viewBox="0 0 24 24" width="40" height="40" aria-hidden><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>
            ) : (
              <Ja src={want} tone={picked ? "ok" : undefined} className="big center" onClick={() => hear(want)} />
            )}
            <Choices list={zhs} right={wantZh} picked={picked} onPick={pick} also={{ [p.aZh]: p.a, [p.bZh]: p.b }} />
          </>
        ) : (
          <>
            <h2 className="kg-q">该说哪句？</h2>
            <p className="kg-scene" lang="zh-Hans">{wantZh}</p>
            <Choices list={list} right={want} picked={picked} onPick={pick} ja also={{ [p.a]: p.aZh, [p.b]: p.bZh }} />
          </>
        )}
      </div>
      <div className="kg-dock">{picked ? <Next onClick={next} /> : <Unsure onPick={pick} />}</div>
    </>
  );
}

// ---- Saying it: voice, keys, or tiles where nothing can be said aloud ----
function Speak({ silent, tiles, busy, onText, onGiveUp, onBuilt, placeholder }: {
  silent: boolean;
  tiles?: Say;
  busy: boolean;
  onText: (text: string, kana?: string) => void;
  onGiveUp?: () => void;
  onBuilt?: (tiles: string[]) => void;
  placeholder?: string;
}) {
  const [keys, setKeys] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [mic, setMic] = useState<MicPhase>("idle");
  const [hearing, setHearing] = useState(false);
  const [built, setBuilt] = useState<number[]>([]);
  const pool = useMemo(() => {
    if (!tiles) return [];
    const real = rich(answerOf(tiles.ja));
    // A lure stands in for the practised part, with whatever else its tile holds (the です after it).
    const at = real.find((t) => t.on)!;
    const mark = marksOf(answerOf(tiles.ja))[0];
    return shuffle([...real.map((t) => t.ja), ...(tiles.lure ?? []).slice(0, 2).map((l) => at.ja.replace(mark, l))]).map((s) => s.replace(/[、。]/g, ""));
  }, [tiles]);
  const need = tiles ? rich(answerOf(tiles.ja)).length : 0;

  async function onRecorded(wav: Blob) {
    setHearing(true);
    setError("");
    try {
      const r = await transcribe(wav);
      recordSpeech(wavSeconds(wav), r.scores?.pron);
      if (!r.text) setError("没听清，再说一次");
      else onText(r.text, r.kana);
    } catch {
      setError("没听清，再说一次");
    } finally {
      setHearing(false);
    }
  }

  const waiting = busy || hearing;
  const typing = keys || (silent && !tiles);
  return (
    <div className="kg-say">
      {error && <p className="kg-err">{error}</p>}
      {waiting ? (
        <div className="kg-wait" role="status" aria-label="正在看"><i /><i /><i /></div>
      ) : typing ? (
        <form
          className="kg-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) onText(text.trim());
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? "日语"} aria-label="日语" maxLength={120} enterKeyHint="done" autoFocus={keys} autoComplete="off" />
          <button type="submit" disabled={!text.trim()} aria-label="完成">↑</button>
        </form>
      ) : silent && tiles ? (
        <>
          <div className="kg-built" aria-live="polite">
            {built.map((k, i) => (
              <button key={`${k}-${i}`} className="kg-tile" onClick={() => setBuilt((b) => b.filter((x) => x !== k))}>{pool[k]}</button>
            ))}
          </div>
          <div className="kg-pool">
            {pool.map((t, k) => (
              <button
                key={k}
                className={`kg-tile${built.includes(k) ? " used" : ""}`}
                disabled={built.includes(k)}
                onClick={() => {
                  sfx("tap");
                  setBuilt((b) => [...b, k]);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <button className="kg-go" disabled={built.length < need} onClick={() => onBuilt?.(built.map((k) => pool[k]))}>好了</button>
        </>
      ) : (
        <div className={`kg-mic mic-${mic}`}>
          <HoldButton compact limit={30} onPhase={setMic} onRecorded={onRecorded} onError={setError} label={<MicIcon />} />
        </div>
      )}
      {!waiting && mic === "idle" && (
        <div className="kg-alt">
          {onGiveUp && <button onClick={onGiveUp}>想不出</button>}
          {!(silent && !tiles) && <button onClick={() => setKeys((k) => !k)}>{keys ? (silent ? "拼一拼" : "用说的") : "打字"}</button>}
        </div>
      )}
    </div>
  );
}
const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-label="说"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></svg>
);

type Shown = { ok: boolean; half?: boolean; said?: string; zh?: string; better?: string };
const shown = (r: Judged, said: string): Shown => ({ ok: r.point, half: r.point && !r.ok, said, zh: r.zh, better: r.better });

// ---- 说出来 ----
export function SayCard({ card, item, piece, silent, done, next }: P<"say">) {
  const say = item.says[card.i] ?? item.says[0];
  const [res, setRes] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => void (live.current = false);
  }, []);

  function settle(r: Shown, quiet = false) {
    verdict(r.ok ? (r.half ? "close" : "right") : "wrong", quiet, true);
    setRes(r);
    done({ right: r.ok, produced: true });
    setTimeout(() => live.current && hear(say.ja), 450);
  }
  async function onText(text: string, kana?: string) {
    if (quick(text, kana, say)) return settle({ ok: true, said: text });
    setBusy(true);
    setError("");
    try {
      const r = await askJudge(item.id, text, item.says.indexOf(say));
      if (live.current) settle(shown(r, text));
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      if (live.current) setBusy(false);
    }
  }
  // Only worth showing when it says something the model answer doesn't.
  const better = res?.better && bareJa(res.better) !== bareJa(plain(answerOf(say.ja))) && bareJa(res.better) !== bareJa(res.said ?? "") ? res.better : "";
  return (
    <>
      <div className="kg-mid">
        <Mend piece={piece} res={res} />
        <p className={`kg-scene${res ? "" : " big"}`} lang="zh-Hans">{say.zh}</p>
        {res && (
          <div className="kg-res">
            <Before src={say.ja} />
            <Ja src={answerOf(say.ja)} tone="ok" className="big center" onClick={() => hear(say.ja)} />
            {res.said && bareJa(res.said) !== bareJa(plain(answerOf(say.ja))) && (
              <p className={`kg-said${res.ok ? "" : " bad"}`}>
                <small>你说的</small>
                {res.said}
              </p>
            )}
            {better && (
              <p className="kg-said ok">
                <small>改成</small>
                {better}
              </p>
            )}
            {(res.zh || !res.ok) && <p className="kg-why" lang="zh-Hans">{res.zh || item.why}</p>}
          </div>
        )}
        {error && <p className="kg-err">{error}</p>}
      </div>
      <div className="kg-dock">
        {res ? (
          <Next onClick={next} />
        ) : (
          <Speak
            silent={silent}
            tiles={say}
            busy={busy}
            onText={onText}
            onGiveUp={() => settle({ ok: false }, true)}
            onBuilt={(b) => {
              const ok = builtRight(b, say);
              settle({ ok, said: ok ? undefined : b.join("") });
            }}
          />
        )}
      </div>
    </>
  );
}

// ---- 自己的事 ----
export function Own({ item, piece, silent, done, next }: P<"own">) {
  const [res, setRes] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => void hear(item.ask.ja), [item]);
  async function onText(text: string) {
    setBusy(true);
    setError("");
    try {
      const r = await askJudge(item.id, text);
      verdict(r.point ? (r.ok ? "right" : "close") : "wrong");
      setRes(shown(r, text));
      done({ right: r.point, produced: true });
      setTimeout(() => play(ttsUrl(r.better, VOICE)).catch(() => {}), 450);
    } catch (e) {
      setError(e instanceof Error ? e.message : "没连上，再试一次");
    } finally {
      setBusy(false);
    }
  }
  const changed = res?.better && bareJa(res.better) !== bareJa(res.said ?? "");
  return (
    <>
      <div className="kg-mid">
        <div className="kg-bubble">
          <Ja src={item.ask.ja} className="big" onClick={() => hear(item.ask.ja)} />
          <p className="kg-zh" lang="zh-Hans">{item.ask.zh}</p>
        </div>
        {res && (
          <div className="kg-res">
            <Mend piece={piece} res={res} />
            <button className="kg-ja big center plain" onClick={() => play(ttsUrl(res.better!, VOICE)).catch(() => {})}>{changed ? res.better : res.said}</button>
            {changed && (
              <p className={`kg-said${res.ok ? "" : " bad"}`}>
                <small>你说的</small>
                {res.said}
              </p>
            )}
            {res.zh && <p className="kg-why" lang="zh-Hans">{res.zh}</p>}
          </div>
        )}
        {error && <p className="kg-err">{error}</p>}
      </div>
      <div className="kg-dock">{res ? <Next onClick={next} /> : <Speak silent={silent} busy={busy} onText={onText} onGiveUp={next} placeholder="用日语回答" />}</div>
    </>
  );
}

// ---- 教小林 ----
export function Teach({ card, item, done, next }: P<"teach">) {
  const t = item.teach;
  const tiles = rich(answerOf(t.said));
  const [found, setFound] = useState(false);
  const [no, setNo] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const [r, setR] = useState<Student | null>(null);
  const [error, setError] = useState("");
  const [call, setCall] = useState<boolean | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [found, sent, r, call]);

  async function explain(s: string) {
    setSent(s);
    setError("");
    try {
      setR(await askStudent(item.id, s, card.ok));
    } catch (e) {
      setError(e instanceof Error ? e.message : "没连上，再试一次");
      setSent("");
    }
  }
  function judge(ok: boolean) {
    const right = ok === r!.ok;
    verdict(right ? "right" : "wrong");
    setCall(ok);
    done({ right: right && r!.got });
    setTimeout(() => hear(r!.right), 450);
  }
  return (
    <>
      <div className="kg-mid kg-chat">
        <Line who>
          <span lang="zh-Hans">前辈，这句哪里怪怪的？</span>
          <div className="kg-ja kg-taps">
            {tiles.map((x, i) => (
              <button
                key={i}
                className={`kg-tap${found && x.on ? " hit" : ""}${no.includes(i) ? " no" : ""}${!found && no.length > 1 && x.on ? " hint" : ""}`}
                disabled={found}
                onClick={() => {
                  unlock();
                  if (x.on) {
                    sfx("pair");
                    buzz();
                    setFound(true);
                  } else {
                    sfx("tap");
                    setNo((n) => [...n, i]);
                  }
                }}
              >
                <Bits tile={x} tone={found ? "bad" : undefined} />
              </button>
            ))}
          </div>
          <small lang="zh-Hans">{t.zh}</small>
        </Line>
        {found && (
          <>
            <Line>
              <Ja src={answerOf(t.right)} tone="ok" onClick={() => hear(t.right)} />
            </Line>
            <Line who>
              <span lang="zh-Hans">为什么呢？</span>
            </Line>
          </>
        )}
        {sent && (
          <Line>
            <span>{sent}</span>
          </Line>
        )}
        {sent && !r && (
          <Line who>
            <div className="kg-wait small" role="status" aria-label="小林在想"><i /><i /><i /></div>
          </Line>
        )}
        {r && (
          <Line who>
            <span lang="zh-Hans">{r.reply}</span>
            <Ja src={r.ja} tone={call === null ? undefined : r.ok ? "ok" : "bad"} onClick={() => hear(r.ja)} />
            <span lang="zh-Hans">这样说对吗？</span>
          </Line>
        )}
        {r && call !== null && (
          <div className="kg-res">
            <Mark ok={call === r.ok} />
            {!r.ok && <Ja src={r.right} tone="ok" className="center" onClick={() => hear(r.right)} />}
            <p className="kg-zh" lang="zh-Hans">{r.zh}</p>
            <p className="kg-why" lang="zh-Hans">{r.why}</p>
          </div>
        )}
        {error && <p className="kg-err">{error}</p>}
        <div ref={end} />
      </div>
      <div className="kg-dock">
        {call !== null ? (
          <Next onClick={next} />
        ) : r ? (
          <div className="kg-ox">
            <button className="x" aria-label="不对" onClick={() => judge(false)}><Cross /></button>
            <button className="o" aria-label="对" onClick={() => judge(true)}><Ring /></button>
          </div>
        ) : found && !sent ? (
          <>
            <form
              className="kg-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) explain(text.trim());
              }}
            >
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="因为…" aria-label="用中文讲给小林听" maxLength={120} enterKeyHint="send" autoComplete="off" />
              <button type="submit" disabled={!text.trim()} aria-label="发送">↑</button>
            </form>
            <div className="kg-alt"><button onClick={next}>跳过</button></div>
          </>
        ) : null}
      </div>
    </>
  );
}
const Line = ({ who, children }: { who?: boolean; children: React.ReactNode }) => (
  <div className={`kg-line ${who ? "kob" : "mine"}`}>
    {who && (
      <svg className="kg-face" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="20" fill="#dfe8ef" /><path d="M8 40c1-10 6-13 12-13s11 3 12 13z" fill="#2f568c" /><circle cx="20" cy="18" r="9" fill="#f6dcc6" /><path d="M10 18c-1-10 5-12 10-12s11 2 10 12c-2-4-4-6-6-6-4 1-9 0-10 0-2 1-3 3-4 6z" fill="#3a2d28" /><circle cx="16.6" cy="19" r="1.1" fill="#3a2d28" /><circle cx="23.4" cy="19" r="1.1" fill="#3a2d28" /><path d="M17.5 23q2.5 2 5 0" stroke="#3a2d28" fill="none" strokeLinecap="round" /></svg>
    )}
    <div>{children}</div>
  </div>
);

