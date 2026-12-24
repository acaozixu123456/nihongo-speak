"use client";

import { BLACK, WHITE, columnOf, plainStem, type Key, type Verb } from "@/lib/verbs-model";

const DROP = "−る"; // drawn as る struck out
export type Lit = Partial<Record<Key, "good" | "bad" | "hint">>;

// Each key says what the verb's last sound becomes on it: 飲む ま み む め も. When the word has to be found
// first, only the rows are written, あ い う え お, so the keys don't give it away.
export const labelsOf = (v: Verb | null): Record<Key, string> => {
  const c = v ? columnOf(v) : ["あ", "い", "う", "え", "お"];
  return { a: c[0], i: c[1], u: c[2], e: c[3], o: c[4], tsu: "っ", n: "ん", ii: "い", ped: v ? plainStem(v) : DROP };
};

// Five white keys for the five rows, three black ones for the sound changes, and the pedal for the verbs that
// only drop their る. gold: how much of a key comes at once by now (0 to 1), leafed from the bottom up.
export default function Piano({ labels, lit = {}, gold, on, press, small, bare }: {
  labels?: Record<Key, string>;
  lit?: Lit;
  gold?: Record<Key, number>;
  on?: Key | null; // the one being looked at
  press?: (k: Key) => void;
  small?: boolean;
  bare?: boolean; // nothing written on the keys
}) {
  const key = (k: Key, cls: string) => (
    <button
      key={k}
      type="button"
      className={`vp-key ${cls} k-${k}${lit[k] ? ` ${lit[k]}` : ""}${on === k ? " on" : ""}`}
      aria-label={labels?.[k] ?? k}
      disabled={!press}
      onPointerDown={(e) => {
        if (!press) return;
        // A finger that slides off still played it; the click that would follow is not a second press.
        e.preventDefault();
        press(k);
      }}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && press && (e.preventDefault(), press(k))}
    >
      {!!gold && <i className="vp-gold" style={{ "--g": gold[k] } as React.CSSProperties} />}
      {!bare && labels && <span lang="ja">{labels[k] === DROP ? <s>る</s> : labels[k]}</span>}
    </button>
  );
  return (
    <div className={`vp${small ? " small" : ""}`} role="group" aria-label="琴键">
      <div className="vp-felt" />
      <div className="vp-keys">
        {WHITE.map((k) => key(k, "white"))}
        {BLACK.map((k) => key(k, "black"))}
      </div>
      {key("ped", "pedal")}
    </div>
  );
}
