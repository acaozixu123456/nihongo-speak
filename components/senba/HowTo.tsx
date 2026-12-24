"use client";

import { VERB, shape } from "@/lib/verbs-model";
import { Cross, Tick } from "@/components/kintsugi/Signs";
import { FingerSign } from "./Finger";
import { Form, Tiles, Word } from "./bits";

// How it is played, in three pictures: the box, the drum, the word.
const v = VERB.get("遊ぶ")!;
export default function HowTo({ ready, onStart, onClose }: { ready: boolean; onStart: () => void; onClose: () => void }) {
  return (
    <div className="fw-how-page" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fw-card how">
        <button className="fw-how-x" aria-label="关闭" onClick={onClose}><Cross /></button>
        <ol>
          <li>
            <p className="kg-ja" lang="ja"><Tiles src="友達{ともだち}と" /><Word v={v} tail="た" /></p>
            <small>红框里的字要换掉</small>
          </li>
          <li>
            <div className="fw-how-drums" lang="ja">{["っ", "ん", "い"].map((k, i) => <b key={k} className={`d${i}`}>{k}{i === 1 && <span><FingerSign /></span>}</b>)}</div>
            <small>点要换成的字</small>
          </li>
          <li>
            <p className="kg-ja" lang="ja"><Tiles src="友達{ともだち}と" /><Form s={shape(v, "た")} tone="ok" /><em><Tick /></em></p>
            <small>变对一句，多一只纸鹤</small>
          </li>
        </ol>
      </div>
      <button className="fw-go" disabled={!ready} onClick={onStart}>起飞</button>
    </div>
  );
}
