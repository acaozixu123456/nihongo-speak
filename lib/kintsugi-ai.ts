import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { ROOT } from "@/content/kintsugi-roots";
import { guide } from "@/lib/kintsugi-guide";
import { parseBook, plain, type Item, type RootId } from "@/lib/kintsugi-model";

// 错题本's AI, all of it Opus 5.6: it decides what the learner believes about their own Japanese.
const MODEL = "claude-opus-5-6";
const workspace = process.env.ANTHROPIC_WORKSPACE_ID;
const client = new Anthropic(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {});
// A request the model's safety check declines by mistake is answered by its stand-in.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

function checkStop(stop: string | null) {
  if (stop === "refusal") throw new Error("AI 没有回答这一句，换个说法再试");
}

async function parsed<T extends z.ZodType>(schema: T, system: string, user: string, effort: "low" | "medium", maxTokens: number): Promise<z.infer<T>> {
  let last: unknown;
  // An answer that doesn't fit the schema (it happens, rarely) is asked for once more.
  for (let k = 0; k < 2; k++) {
    try {
      const res = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: maxTokens + 8000,
        ...FALLBACK,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort, format: betaZodOutputFormat(schema) },
      });
      checkStop(res.stop_reason);
      if (res.parsed_output) return res.parsed_output as z.infer<T>;
      last = new Error(`AI 返回格式不对（${res.stop_reason}）`);
    } catch (e) {
      if (e instanceof Anthropic.APIError) throw e;
      last = e;
    }
  }
  throw last;
}

async function written(system: string, user: string): Promise<string> {
  const res = await client.beta.messages
    .stream({ model: MODEL, max_tokens: 24000, ...FALLBACK, system, messages: [{ role: "user", content: user }], output_config: { effort: "medium" } })
    .finalMessage();
  checkStop(res.stop_reason);
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

// ---- A mistake added by hand ----
// Typed, pasted (with or without the correction) or said: found, sorted under its cause, practice written.
export async function mistakes(text: string, day: string, id: (k: number) => string): Promise<{ items: Item[]; ok: string }> {
  const system = `${guide()}
---
学习者在自己的错题本里加了一段话。可能只有自己说错的一句，也可能带着改正或中文说明。
- 找出里面真正的错（语法、用词、语气），最多三处，按重要的先后，每处写一个块。编号写 1、2、3，日期写 ${day}。
- 有改正的话照改正写，除非改正本身错了。
- 可能是语音识别的文字，同音的汉字、标点不算错。
- 完全没有错，就只写一行：OK 加一个空格，加中文一句（20 字以内）说这句没问题。
- 只写块，不写别的话，不用代码框。`;
  let answer = await written(system, text);
  const ok = /^OK\s+(.+)$/m.exec(answer);
  if (ok && !/^#/m.test(answer)) return { items: [], ok: ok[1].trim() };
  let { items, errors } = parseBook(answer);
  if (errors.length) {
    console.warn("kintsugi: asked to fix its format:", errors.join(" / "));
    answer = await written(system, `${text}\n\n---\n你上次写的：\n${answer}\n\n格式有错：\n${errors.join("\n")}\n\n改好，全部重写一遍。`);
    ({ items, errors } = parseBook(answer));
  }
  if (!items.length) throw new Error("没看懂这一句，换个写法再试");
  return { items: items.map((it, k) => ({ ...it, id: id(k), d: day })), ok: "" };
}

// ---- A sentence of the learner's own ----
const JudgeSchema = z.object({
  point: z.boolean().describe("考点用对了吗。没有用到考点也算 false"),
  ok: z.boolean().describe("整句意思通、日本人听着自然吗（小地方不完美但不影响，算 true）"),
  better: z.string().describe("改好的日语整句，尽量保留学习者的词。本来就对就原样写"),
  zh: z.string().describe("一句中文，30 字以内。错了说错在哪、画面是什么；对了就指出对的那一点"),
});
export type Judged = z.infer<typeof JudgeSchema>;

const COACH = `你是一位只抓重点的日语老师，学生是在日本 IT 公司工作的中国人，日语 N4 到 N3。
学生的话可能来自语音识别：同音的汉字、假名还是汉字、标点、数字写法，都不算错。普通形和です・ます的差别，考点不是语气时不算错。
中文说明用简体，口语，短，不用语法术语堆砌。`;

const cause = (r: RootId) => `病根：${ROOT[r].name}。${ROOT[r].core}${ROOT[r].more}`;

export const judgeSay = (it: Item, zh: string, ja: string, said: string) =>
  parsed(
    JudgeSchema,
    `${COACH}\n学生看到一句中文，自己说成日语。不要求和参考句一样，只要意思对、考点对。换了词、换了说法但考点正确而且自然，就是对的。`,
    `考点来自学生以前的错：「${plain(it.said)}」应为「${plain(it.right)}」。${it.why}\n${cause(it.root)}\n\n中文：${zh}\n参考句：${ja}\n学生说的：${said}`,
    "low",
    600,
  );

export const judgeOwn = (it: Item, said: string) =>
  parsed(
    JudgeSchema,
    `${COACH}\n老师问了学生自己的事，学生自由回答。内容不评判。看考点有没有用对；如果他的回答不需要用到考点，但整句正确自然，point 也算 true。`,
    `考点来自学生以前的错：「${plain(it.said)}」应为「${plain(it.right)}」。${it.why}\n${cause(it.root)}\n\n老师问：${plain(it.ask.ja)}\n学生答：${said}`,
    "low",
    600,
  );

// ---- 教小林 ----
// The learner explains someone else's mistake; the student answers from that explanation alone, then tries
// a new sentence with it. Explaining, and then checking whether the explanation held, is the deepest step.
const StudentSchema = z.object({
  got: z.boolean().describe("学习者的解释抓住了病根吗（用词不专业没关系，方向对就是 true）"),
  reply: z.string().describe("小林的回答，中文，40 字以内，口语。got 为 true：用自己的话复述刚学到的道理。got 为 false：说出还不明白的地方，并自己猜一个接近正确的道理"),
  ja: z.string().describe("小林照这个道理新写的一句日语（写法：駅{えき}|[で]|友達{ともだち}を|待{ま}ちます。考点放 [ ]，汉字带读音，切成 3 到 6 块）。N4 的词，15 字以内"),
  ok: z.boolean().describe("小林这句对不对。大约一半的时候让它错，错就错在同一个病根上"),
  right: z.string().describe("正确的句子，同样的写法。ok 为 true 时和 ja 一样"),
  zh: z.string().describe("这句的中文，简短"),
  why: z.string().describe("为什么对或错，中文 25 字以内"),
});
export type Student = z.infer<typeof StudentSchema>;

export const student = (it: Item, explained: string, wantOk: boolean) =>
  parsed(
    StudentSchema,
    `你扮演小林，一个刚开始学日语的中国人。你写错了一句，前辈（学习者）用一句话告诉你为什么错。你只能从前辈这句话里学，不能突然变成专家。然后你照着这个道理，马上造一个新句子请前辈看。
这次的新句子：${wantOk ? "写对（ok 为 true），但选一个容易让人怀疑的场面" : "写错（ok 为 false），错在同一个病根上，看着像对的"}。`,
    `${cause(it.root)}\n小林写错的：${plain(it.teach.said)}\n正确的：${plain(it.teach.right)}（${it.teach.zh}）\n前辈的解释：${explained || "（没说话）"}`,
    "low",
    900,
  );
