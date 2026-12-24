// The shells there are. Each is one or more layers of sparks: how many, how far, how they fall, what colours
// they burn through. Sizes are in heights of the screen.
type V3 = [number, number, number];
export type Layer = {
  form?: "ball" | "ring" | "icon";
  n: number;
  r: number;
  k: number; // how soon the air stops them
  g: number; // how they fall
  trail: number; // seconds of light behind each
  life: number;
  wide: number;
  tw: number; // glitter towards the end
  mid: number; // when the second colour turns into the third
  power: number;
  delay: number;
  flash: number;
  c: V3[]; // as it bursts, in flower, dying
  at?: [number, number][]; // several small ones at once
};
export type Shell = { life: number; layers: Layer[] };

const WHITE: V3 = [1.6, 1.5, 1.3];
export const INKS: Record<string, V3> = {
  gold: [1.5, 0.95, 0.34], ember: [1.15, 0.36, 0.1], red: [1.6, 0.26, 0.2], pink: [1.55, 0.5, 0.78], violet: [0.95, 0.45, 1.6],
  blue: [0.35, 0.62, 1.7], cyan: [0.4, 1.2, 1.5], green: [0.45, 1.35, 0.55], lemon: [1.45, 1.35, 0.5], silver: [1.25, 1.3, 1.45], peach: [1.6, 0.8, 0.5],
};
const base: Layer = { n: 130, r: 0.17, k: 2.3, g: 0.055, trail: 0.42, life: 2.1, wide: 1.5, tw: 0.4, mid: 0.42, power: 1, delay: 0, flash: 1, c: [WHITE, INKS.gold, INKS.ember] };
const L = (o: Partial<Layer>): Layer => ({ ...base, ...o });

// 菊: long tails; 牡丹: round lights without tails; 冠: gold that hangs and falls like a willow; 椰子: a few thick
// fronds; 千輪: many little flowers; 型物: a picture.
export const kiku = (a: V3, b: V3): Shell => ({ life: 2.5, layers: [L({ c: [WHITE, a, b], trail: 0.5, n: 140 }), L({ n: 46, r: 0.075, trail: 0.2, c: [WHITE, b, a], flash: 0, life: 1.7, wide: 1.6 })] });
export const botan = (a: V3, b: V3): Shell => ({ life: 2.3, layers: [L({ c: [WHITE, a, a], trail: 0.07, n: 150, wide: 2.5, r: 0.165, tw: 0.15, life: 1.8 }), L({ n: 60, r: 0.09, trail: 0.06, wide: 2.3, c: [WHITE, b, b], flash: 0, life: 1.7 })] });
export const ringed = (a: V3, b: V3): Shell => ({ life: 2.3, layers: [L({ c: [WHITE, a, a], n: 90, trail: 0.12, wide: 2.1, r: 0.125, life: 1.8 }), L({ form: "ring", n: 40, r: 0.2, trail: 0.12, wide: 2.3, c: [WHITE, b, b], flash: 0, life: 1.8 })] });
export const yashi = (a: V3): Shell => ({ life: 2.6, layers: [L({ n: 22, r: 0.2, trail: 0.75, wide: 2.9, c: [WHITE, a, INKS.gold], k: 1.9, g: 0.09, life: 2.3 })] });
export const kamuro = (size = 1): Shell => ({ life: 4.6, layers: [L({ n: 190, r: 0.235 * size, k: 1.55, g: 0.085, trail: 1.15, life: 4.1, wide: 1.35, tw: 1, mid: 0.5, c: [WHITE, [1.35, 0.86, 0.34], [1.0, 0.5, 0.16]], flash: 1.5 })] });
export const senrin = (a: V3, b: V3): Shell => ({
  life: 2.9,
  layers: [
    L({ n: 60, r: 0.15, trail: 0.12, life: 0.75, power: 0.6, c: [WHITE, INKS.gold, INKS.ember], flash: 0.7 }),
    ...[a, b, INKS.silver].map((c, i) => L({ n: 30, r: 0.052, trail: 0.12, wide: 1.7, life: 1.15, delay: 0.5 + i * 0.13, c: [WHITE, c, c], flash: 0.35, k: 3.4, g: 0.03, at: [[0.1, 0.04], [-0.09, 0.075], [0.02, -0.095], [-0.115, -0.05], [0.125, -0.075], [0.03, 0.125]].filter((_, j) => j % 3 === i) as [number, number][] })),
  ],
});
export const picture = (a: V3): Shell => ({ life: 3.2, layers: [L({ form: "icon", n: 0, r: 0.16, k: 4.6, g: 0.012, trail: 0.1, life: 2.9, wide: 2.5, tw: 0.25, mid: 0.8, c: [WHITE, a, a], flash: 0.9, power: 1.15 }), L({ n: 40, r: 0.19, trail: 0.12, life: 0.9, power: 0.4, flash: 0 })] });

export const SHELLS: Record<string, Shell> = {
  kiku: kiku(INKS.gold, INKS.red),
  botan: botan(INKS.pink, INKS.lemon),
  ring: ringed(INKS.cyan, INKS.gold),
  yashi: yashi(INKS.red),
  kamuro: kamuro(),
  senrin: senrin(INKS.pink, INKS.cyan),
};
