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

// The launching tubes, laid out like a piano: five paper lanterns for the five rows, three lacquer ones for the
// sound changes, and the long one for the verbs that only drop their る. Each glows in the colour of its firework.
export default function Keys({ labels, lit = {}, press, bare }: { labels: Record<Key, string>; lit?: Lit; press?: (k: Key, el: HTMLElement) => void; bare?: boolean }) {
  const key = (k: Key, cls: string) => (
    <button
      key={k}
      type="button"
      data-k={k}
      className={`hk ${cls} k-${k}${lit[k] ? ` ${lit[k]}` : ""}`}
      aria-label={labels[k]}
      disabled={!press}
      onPointerDown={(e) => {
        if (!press) return;
        // A finger that slides off still played it; the click that would follow is not a second press.
        e.preventDefault();
        const el = e.currentTarget;
        el.classList.remove("shot");
        void el.offsetWidth;
        el.classList.add("shot");
        press(k, el);
      }}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && press && !e.repeat && (e.preventDefault(), press(k, e.currentTarget))}
    >
      <i />
      {!bare && <span lang="ja">{labels[k] === DROP ? <s>る</s> : labels[k]}</span>}
    </button>
  );
  return (
    <div className="hk-set" role="group" aria-label="发射台">
      <div className="hk-row">
        {WHITE.map((k) => key(k, "white"))}
        {BLACK.map((k) => key(k, "black"))}
      </div>
      {key("ped", "pedal")}
    </div>
  );
}
