// The pages of 一指成词: from where each country is at its best, and what paper it is printed on.
import type { Dye } from "./folio";
import type { RGB } from "./kit";
import type { Country } from "./land";
import type { Season } from "./light";

// kind: which of a country's three pieces of land; at: how far into it; y, turn, pitch: how high the glass is, and where it looks;
// bird: how far the crane keeps out of the middle, in widths and heights of the glass, so that it isn't before what one came to see.
export type Page = { c: Country; kind: number; at: number; y: number; turn: number; pitch: number; bird: [number, number]; light?: Season };
const LEVEL = [4.6, 0, -0.02] as const, HIGH = [15, 0.1, -0.22] as const, LOW = [1.7, -0.28, 0.1] as const;
const page = (c: Country, kind: number, half: 0 | 1, [y, turn, pitch]: readonly [number, number, number], bird: [number, number] = [0, 0], light?: Season): Page => ({ c, kind, at: 8 + half * 48, y, turn, pitch, bird, light });
export const VIEWS: Partial<Record<Country, Page[]>> = {
  haru: [page("haru", 1, 1, HIGH, [0.2, -0.06]), page("haru", 0, 0, LEVEL, [0, 0.02]), page("haru", 2, 0, LOW, [0.1, -0.09]), page("haru", 1, 0, LEVEL, [0.12, -0.04]), page("haru", 0, 0, LOW, [0.17, -0.08])],
  natsu: [page("natsu", 0, 0, LEVEL), page("natsu", 1, 0, LOW), page("natsu", 2, 0, LEVEL), page("natsu", 2, 0, LOW)],
  aki: [page("aki", 0, 1, LOW, [0.1, -0.03]), page("aki", 2, 1, LEVEL), page("aki", 0, 0, LEVEL), page("aki", 2, 1, LOW, [0.18, -0.06])],
  fuyu: [page("fuyu", 1, 0, LOW, [0.16, -0.03]), page("fuyu", 2, 0, HIGH, [0.12, -0.1]), page("fuyu", 2, 0, LEVEL), page("fuyu", 0, 0, HIGH, [0, 0.03]), page("fuyu", 2, 0, LOW, [-0.02, -0.07])],
  // Here it is before the moon, and nowhere else.
  ten: [page("ten", 2, 0, LOW, [0.16, -0.02], "tsuki"), page("ten", 0, 0, [1.7, -0.06, 0.1], [0.17, -0.02], "tsuki"), page("ten", 2, 1, LEVEL, [0, 0], "tsuki")],
  asa: [page("asa", 2, 0, LEVEL, [0.2, -0.03]), page("asa", 2, 1, HIGH, [-0.16, 0]), page("asa", 2, 1, LEVEL, [0.17, -0.05])],
};
// So that no two after each other are of one colour or of one kind: rose, night, gold, dawn, ice, green.
const ROUND: Country[] = ["haru", "ten", "aki", "asa", "fuyu", "natsu"];
export const PAPERS = ROUND;
// The next of them: a country not seen yet, or seen the longest ago. done: those there were, the one we are in the last of them.
export function pageAfter(done: Country[], has: (c: Country) => boolean, seed = 0): Page | null {
  const here = done[done.length - 1], at = Math.max(0, ROUND.indexOf(here)), times = (c: Country) => done.filter((x) => x === c).length;
  const c = ROUND.map((_, i) => ROUND[(at + 1 + i) % ROUND.length]).filter((x) => x !== here && has(x)).sort((a, b) => times(a) - times(b))[0], all = VIEWS[c];
  return all ? all[(times(c) + seed) % all.length] : null;
}

const hex = (x: number): RGB => [(x >> 16) / 255, ((x >> 8) & 255) / 255, (x & 255) / 255];
const dye = (c: number, line: number, kind: 0 | 1 | 2): Dye => ({ c: hex(c), line: hex(line), kind });
export const DYES: Record<Country, Dye> = {
  haru: dye(0xb5476c, 0xf5c9d2, 2), natsu: dye(0x1d6a5e, 0xa6dcc2, 1), aki: dye(0xb4561f, 0xf7ca88, 0), fuyu: dye(0x2a5a9c, 0xcfe5f7, 0),
  ten: dye(0x3a3482, 0xc9c1f5, 1), asa: dye(0xcf7a4c, 0xffe9c6, 2), mizu: dye(0x2c4f8c, 0xc5dcf5, 0),
};
