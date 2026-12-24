"use client";

import type { FigKind } from "@/content/kintsugi-roots";

// The one image behind each cause. Left and right halves show the two sides of the choice, each with the
// little word that goes with it, so the word and the picture are remembered together.
const INK = "#1f2a3a";
const BLUE = "#2f568c";
const GOLD = "#c48f22";
const RED = "#b8432f";
const SOFT = "#dfe6ec";

const T = ({ x, y, s = 15, c = INK, w = 500, a = "middle", d, children }: { x: number; y: number; s?: number; c?: string; w?: number; a?: "middle" | "start" | "end"; d?: number; children: React.ReactNode }) => (
  <text x={x} y={y} fontSize={s} fill={c} fontWeight={w} textAnchor={a} className={d === undefined ? undefined : "kf-in"} style={d === undefined ? undefined : { animationDelay: `${d}s` }}>
    {children}
  </text>
);
// The particle or ending itself, in a round seal.
const Seal = ({ x, y, c, t, d = 0.9, r = 17 }: { x: number; y: number; c: string; t: string; d?: number; r?: number }) => (
  <g className="kf-pop" style={{ animationDelay: `${d}s`, transformOrigin: `${x}px ${y}px` }}>
    {t.length > 1 ? <rect x={x - t.length * 8.5 - 8} y={y - 15} width={t.length * 17 + 16} height="30" rx="15" fill={c} /> : <circle cx={x} cy={y} r={r} fill={c} />}
    <text x={x} y={y + 6} fontSize="17" fontWeight="700" fill="#fff" textAnchor="middle">{t}</text>
  </g>
);
const Man = ({ x, y, c = INK, k = 1 }: { x: number; y: number; c?: string; k?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill={c}>
    <circle cy="-24" r="8" />
    <path d="M-11 10c0-16 3-23 11-23s11 7 11 23z" />
  </g>
);
const Box = ({ x, y, w, t, c = INK, f = "#fff", d }: { x: number; y: number; w: number; t: string; c?: string; f?: string; d?: number }) => (
  <g className={d === undefined ? undefined : "kf-in"} style={d === undefined ? undefined : { animationDelay: `${d}s` }}>
    <rect x={x} y={y} width={w} height="38" rx="9" fill={f} stroke={c} strokeWidth="1.6" />
    <text x={x + w / 2} y={y + 25} fontSize="17" fontWeight="500" fill={c} textAnchor="middle">{t}</text>
  </g>
);
const Wheels = ({ x, w, y }: { x: number; w: number; y: number }) => (
  <g fill={INK}><circle cx={x + 14} cy={y} r="4.5" /><circle cx={x + w - 14} cy={y} r="4.5" /></g>
);

function Body({ kind }: { kind: FigKind }) {
  switch (kind) {
    case "stage":
      return (
        <>
          <path className="kf-line" pathLength={1} d="M26 34C54 12 86 22 92 82" fill="none" stroke={BLUE} strokeWidth="3" />
          <path className="kf-in" style={{ animationDelay: ".6s" }} d="M84 76l8 14 9-13z" fill={BLUE} />
          <ellipse cx="92" cy="104" rx="26" ry="7" fill="none" stroke={BLUE} strokeWidth="1.5" opacity=".4" />
          <ellipse cx="92" cy="104" rx="12" ry="3.6" fill={BLUE} />
          <Seal x={56} y={58} c={BLUE} t="に" />
          <T x={92} y={142} s={16}>駅に着く</T>
          <path className="kf-in" style={{ animationDelay: ".5s" }} d="M232 6L196 104h84L244 6z" fill="#f4e2ac" opacity=".55" />
          <path d="M184 104h108l10 12H174z" fill={GOLD} />
          <g className="kf-sway" style={{ transformOrigin: "238px 104px" }}><Man x={238} y={94} /></g>
          <Seal x={284} y={58} c={GOLD} t="で" d={1.2} />
          <T x={238} y={142} s={16}>駅で待つ</T>
        </>
      );
    case "hand":
      return (
        <>
          <Man x={34} y={88} />
          <g className="kf-push"><path d="M50 72h30" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g>
          <g className="kf-shove"><rect x="92" y="62" width="30" height="34" rx="4" fill={BLUE} /><path d="M122 68c12 0 12 20 0 20" fill="none" stroke={BLUE} strokeWidth="4" /></g>
          <Seal x={86} y={34} c={BLUE} t="を" />
          <T x={82} y={134} s={16}>お茶を飲む</T>
          <circle className="kf-glow" cx="238" cy="72" r="40" fill="#f4e2ac" />
          <path d="M220 86c-6-22 4-30 8-38l8 9h6l8-9c4 8 12 18 6 38-6 12-30 12-36 0z" fill={INK} />
          <circle cx="231" cy="72" r="2.4" fill="#fff" /><circle cx="246" cy="72" r="2.4" fill="#fff" />
          <Seal x={284} y={38} c={GOLD} t="が" d={1.2} />
          <T x={238} y={134} s={16}>猫が好き</T>
        </>
      );
    case "pick":
      return (
        <>
          <path d="M18 42h124v44H72L58 98l1-12H18z" fill="#fff" stroke={BLUE} strokeWidth="1.8" />
          <T x={42} y={71} s={17} w={700} c={BLUE}>今日</T>
          <T x={108} y={71} s={16} c="#8794a3" d={0.9}>休みです</T>
          <Seal x={76} y={40} c={BLUE} t="は" />
          <T x={80} y={134} s={16}>今日は休みです</T>
          {[186, 212, 264, 290].map((x) => <circle key={x} cx={x} cy="84" r="9" fill={SOFT} />)}
          <path className="kf-in" style={{ animationDelay: ".5s" }} d="M230 8l-14 92h44L246 8z" fill="#f4e2ac" opacity=".7" />
          <circle cx="238" cy="84" r="12" fill={GOLD} />
          <Seal x={272} y={38} c={GOLD} t="が" d={1.2} />
          <T x={238} y={134} s={16}>これが一番です</T>
        </>
      );
    case "couple":
      return (
        <>
          {([[8, "母", "の", "写真", BLUE], [60, "有名", "な", "店", GOLD], [112, "新しい", "", "店", "#4f8a78"]] as const).map(([y, a, j, b, c], k) => (
            <g key={y}>
              <Box x={34} y={y} w={90} t={a} d={k * 0.35} />
              {j ? <Seal x={160} y={y + 19} c={c} t={j} d={0.3 + k * 0.35} r={15} /> : <path className="kf-in" style={{ animationDelay: "1s" }} d="M128 131h64" stroke={c} strokeWidth="5" strokeLinecap="round" />}
              <Box x={196} y={y} w={90} t={b} d={0.15 + k * 0.35} />
            </g>
          ))}
        </>
      );
    case "train":
      return (
        <>
          <g className="kf-roll">
            <Box x={20} y={26} w={104} t="終わる" c={BLUE} />
            <Wheels x={20} w={104} y={68} />
            <Box x={130} y={26} w={84} t="時間" />
            <Wheels x={130} w={84} y={68} />
            <path d="M124 48h6" stroke={INK} strokeWidth="4" />
          </g>
          <path d="M8 74h304" stroke={SOFT} strokeWidth="3" />
          <g opacity=".95">
            <Box x={20} y={98} w={70} t="終わり" c="#8794a3" d={0.8} />
            <Box x={228} y={98} w={72} t="時間" c="#8794a3" d={0.8} />
            <Box x={112} y={98} w={92} t="終わるの" c="#8794a3" d={0.9} />
            <path className="kf-in" style={{ animationDelay: "1.3s" }} d="M36 106l38 24m0-24l-38 24M136 106l44 24m0-24l-44 24" stroke={RED} strokeWidth="3" strokeLinecap="round" />
          </g>
        </>
      );
    case "tail":
      return (
        <>
          {([["食べ", "ます", "に行く", BLUE], ["忙し", "い", "かった", GOLD], ["行", "く", "って", "#4f8a78"]] as const).map(([stem, off, on, c], k) => (
            <g key={stem} transform={`translate(0 ${10 + k * 48})`}>
              <Box x={20} y={0} w={66} t={stem} />
              <g className="kf-off" style={{ animationDelay: `${0.5 + k * 0.35}s` }}><Box x={84} y={0} w={54} t={off} c="#8794a3" /></g>
              <path d="M156 19h26m-7-6l7 6-7 6" fill="none" stroke="#8794a3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <Box x={198} y={0} w={54} t={stem.length > 1 ? stem : "行"} />
              <g className="kf-in" style={{ animationDelay: `${0.8 + k * 0.35}s` }}><Box x={248} y={0} w={66} t={on} c={c} f="#fbf8ef" /></g>
            </g>
          ))}
        </>
      );
    case "time":
      return (
        <>
          <path d="M214 4v140" stroke={RED} strokeWidth="1.6" strokeDasharray="4 4" />
          <T x={214} y={156} s={13} c={RED}>今</T>
          {[0, 1, 2].map((k) => <path key={k} d={`M20 ${28 + k * 46}h284`} stroke={SOFT} strokeWidth="3" />)}
          {[50, 104, 158, 212, 266].map((x, k) => <circle key={x} className="kf-pop" style={{ animationDelay: `${k * 0.12}s`, transformOrigin: `${x}px 28px` }} cx={x} cy="28" r="7" fill={BLUE} />)}
          <path className="kf-line" pathLength={1} style={{ animationDelay: ".7s" }} d="M116 74h140" stroke={GOLD} strokeWidth="13" strokeLinecap="round" />
          <path className="kf-in" style={{ animationDelay: "1.3s" }} d="M34 120h180" stroke={INK} strokeWidth="11" strokeLinecap="round" strokeDasharray="1 17" opacity=".35" />
          <circle className="kf-in" style={{ animationDelay: "1.6s" }} cx="262" cy="120" r="8" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 3" />
          <T x={20} y={14} s={13} a="start" c={BLUE} w={700}>毎朝飲みます</T>
          <T x={20} y={60} s={13} a="start" c={GOLD} w={700}>今飲んでいます</T>
          <T x={20} y={106} s={13} a="start" w={700}>まだ飲んでいません</T>
        </>
      );
    case "who":
      return (
        <>
          <Man x={40} y={66} c="#8794a3" /><Man x={134} y={66} c={BLUE} />
          <path className="kf-line" pathLength={1} d="M58 48h54" stroke={BLUE} strokeWidth="3.4" /><path className="kf-in" style={{ animationDelay: ".6s" }} d="M108 40l14 8-14 8z" fill={BLUE} />
          <Seal x={86} y={24} c={BLUE} t="くれる" />
          <T x={134} y={94} s={13} c={BLUE}>私</T>
          <T x={86} y={138} s={15}>作ってくれた</T>
          <path className="kf-line" pathLength={1} d="M170 20v104" stroke={SOFT} strokeWidth="2" />
          <g className="kf-in" style={{ animationDelay: ".7s" }}><circle cx="214" cy="38" r="13" fill={GOLD} opacity=".9" /><path d="M200 38a14 14 0 1 1 6 12" fill="none" stroke={GOLD} strokeWidth="2.4" /></g>
          <T x={268} y={43} s={15} d={0.7}>終わる</T>
          <g className="kf-in" style={{ animationDelay: "1.1s" }}><Man x={186} y={112} k={0.8} /><path d="M196 100h9" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle cx="217" cy="100" r="11" fill={GOLD} /></g>
          <T x={277} y={105} s={15} d={1.1}>終わらせる</T>
        </>
      );
    case "near":
      return (
        <>
          <Man x={38} y={58} /><Man x={66} y={58} c={BLUE} />
          <path d="M20 74h64" stroke={SOFT} strokeWidth="3" />
          <Box x={120} y={26} w={128} t="わからない" c="#8794a3" d={0.4} />
          <T x={264} y={51} s={14} a="start" c="#8794a3" d={0.4}>友达</T>
          <Man x={38} y={134} /><g className="kf-slide"><Man x={96} y={134} c={BLUE} /></g>
          <path d="M20 150h96" stroke={SOFT} strokeWidth="3" />
          <Box x={120} y={102} w={128} t="わかりません" c={GOLD} d={1} />
          <T x={264} y={127} s={14} a="start" c={GOLD} d={1}>同事</T>
        </>
      );
    case "split":
      return (
        <>
          <Box x={12} y={56} w={78} t="问题" c="#8794a3" />
          {([[12, "課題", "要解决", BLUE], [60, "質問", "想问", GOLD], [108, "不具合", "出错了", RED]] as const).map(([y, t, z, c], k) => (
            <g key={t}>
              <path className="kf-line" pathLength={1} style={{ animationDelay: `${k * 0.3}s` }} d={`M92 75C124 75 120 ${y + 19} 148 ${y + 19}`} fill="none" stroke={c} strokeWidth="2.6" />
              <Box x={150} y={y} w={80} t={t} c={c} d={0.3 + k * 0.3} />
              <T x={244} y={y + 25} s={14} a="start" c="#6b7785" d={0.4 + k * 0.3}>{z}</T>
            </g>
          ))}
        </>
      );
    case "beat":
      return (
        <>
          {(["もってない", "もったいない"] as const).map((w, row) => (
            <g key={w}>
              {[...w].map((ch, k) => (
                <g key={k} className="kf-pop" style={{ animationDelay: `${row * 1.1 + k * 0.17}s`, transformOrigin: `${36 + k * 49}px ${40 + row * 72}px` }}>
                  <circle cx={36 + k * 49} cy={40 + row * 72} r="21" fill={ch === "っ" ? "#fff" : row ? GOLD : BLUE} stroke={row ? GOLD : BLUE} strokeWidth="2" />
                  <text x={36 + k * 49} y={47 + row * 72} fontSize="19" fontWeight="700" textAnchor="middle" fill={ch === "っ" ? (row ? GOLD : BLUE) : "#fff"}>{ch}</text>
                </g>
              ))}
            </g>
          ))}
          <T x={12} y={12} s={13} a="start" c={BLUE} w={700}>没有</T>
          <T x={12} y={84} s={13} a="start" c={GOLD} w={700}>可惜</T>
        </>
      );
  }
}

export default function Fig({ kind }: { kind: FigKind }) {
  return (
    <svg className="kg-fig" viewBox="0 0 320 160" role="img" aria-hidden>
      <Body kind={kind} />
    </svg>
  );
}
