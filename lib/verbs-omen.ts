// 言灵, heard to the end: what the whole ending of a word means, and so what comes about in the world of the game. 買って is
// a bridge, 買っていません a bridge that isn't finished: whatever is said last has the last word.
import { plain, type Src } from "@/lib/kintsugi-model";
import { formOf } from "@/lib/verbs-model";

export const OMENS = [
  "te", "keep", "may", "mada", "oops", "please", // して; している; してもいい; まだ していません; してしまいました; してください
  "ta", "never", // した; しなかった
  "nai", "must", "spare", // しない; しなければなりません; しなくてもいい
  "tai", "loath", // したい; したくない
  "masu", "pot", "unable", "much", "ren", // します; できる; できない; しすぎる; しながら
  "dic", "vol", "ba", "pass", "caus", "imp",
] as const;
export type Omen = (typeof OMENS)[number];
// The ones in which it does not happen.
export const DENIED: Omen[] = ["mada", "never", "nai", "spare", "loath", "unable"];

const NOT = /^(ない(?!と)|ません)/;
export function omenOf(tail: string, after: Src = ""): Omen {
  const f = formOf(tail);
  // As far as the word itself goes, and what leans on it: up to the next stop.
  const all = (tail + plain(after)).replace(/^で(?!す)/, "て").replace(/^だ/, "た").replace(/^じゃ/, "ちゃ"), w = all.split(/[、。！？!?」…]/)[0], denied = NOT.test(w.slice(1));
  const past = /^(なかった|ませんでした)/;
  switch (f) {
    case "nai":
      if (/^(なければよかった)/.test(w)) return "ba";
      // なければ なりません must; 脱がなければ 入れません, 確かめないと 心配です: only if not.
      if (/^(なければ|なきゃ|ないと(?!決|言))/.test(w)) return /^(なければ|なきゃ|ないと)($|[。！…」]|な[らりっ]|いけ|だめ|駄目|いか)/.test(all) ? "must" : "ba";
      if (/^(なくても|なくて(大丈夫|いい))/.test(w)) return "spare";
      return /^なかった/.test(w) ? "never" : "nai";
    case "masu":
      return past.test(w) ? "never" : /^ません/.test(w) ? "nai" : /^ました/.test(w) ? "ta" : "masu";
    case "tai":
      return /^たく(ない|なかった|ありません)/.test(w) ? "loath" : "tai";
    case "ren":
      if (/^すぎ/.test(w)) return "much";
      if (/^なさい/.test(w)) return "imp";
      if (/^にくい/.test(w)) return "unable";
      if (/^やす/.test(w)) return "pot";
      if (/^そうに?な/.test(w)) return "spare"; // it nearly happened
      return /^に/.test(w) ? "te" : "ren"; // there, to do it
    case "pot":
      return denied || /^え(なかった|ませんでした)/.test(w) ? "unable" : "pot";
    case "pass":
      return /^れたい/.test(w) ? "tai" : /^れたくな/.test(w) ? "loath" : denied ? "nai" : "pass";
    case "caus":
      return /^せた[いく]/.test(w) ? "tai" : "caus";
    case "te":
      if (/^(て|ちゃ)い?(ません|ない|なかった)/.test(w)) return "mada";
      if (/^(てしま|ちゃ[うっ])/.test(w)) return "oops";
      if (/^てください/.test(w) || /^て[！]/.test(all)) return "please";
      if (/^(て|ちゃ)い?(る|ます|ました|た)/.test(w)) return "keep";
      if (/^ても(いい|よ[くいか]|大丈夫|構|かま)/.test(w)) return "may";
      return "te";
    case "ta":
      // 飲んだら、…, 呼んだら 雨が止みました: that is done, and then. Only what hasn't happened is an if.
      return /^たら/.test(w) ? (!plain(after).replace(/[、…]/g, "") || /(した|かった)。?$/.test(plain(after)) ? "te" : "ba") : "ta";
    default:
      return f;
  }
}
