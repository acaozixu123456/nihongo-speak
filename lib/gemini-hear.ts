import { people } from "@/content/calls";
import { retellRead } from "@/lib/claude";
import { vertexAccess } from "@/lib/vertex-tts";
import { apiKey, geminiConfigured } from "@/lib/gemini-tts";
import { helpRules, type HelpCtx } from "@/lib/help-prompt";

// 三回話す's ears: Gemini on Vertex AI (billed to the Google Cloud credit) writes down a telling word
// for word, mistakes, restarts and えっと included, so the one fix is about what was really said and
// not about what the recogniser misheard. The client cuts the recording at every silence of a second
// or more. Each piece is written down on its own: given the whole story, the model "heard" what fits
// it (a past-tense story turned a spoken 行きます into 行きました every time), alone it writes what was
// said. A second, text-only call (Haiku, faster at it) then says which silences fell in the middle of a sentence (stuck)
// rather than between sentences (planning the next one, as native speakers do too), and gives the
// listener's reaction to what was actually told.

export type HeardRun = { text: string; kana: string; cut: boolean };
// ms: how long writing down and reading took, to watch the wait after a telling.
// good: one expression said well, word for word from the telling ("" when none).
export type Heard = { runs: HeardRun[]; reaction: string; good: string; ms: [number, number] };

const MODEL = "gemini-3.8-flash";
// Pieces written down at once; a telling has up to a few dozen. 16 at once ran into 429s.
const PARALLEL = 8;
// Writing down what was heard needs no thinking; with the model's default (medium) it took ~8s a piece,
// and its thoughts count against maxOutputTokens. "low" is the least this model takes: it turns
// "minimal" away, and for a week (found 2026-11-23 in the log) the setting was then dropped and every
// recording was thought over at the default: 6 to 15 s for a 3 s clip, some never done in time.
// Dropped (and not asked for again) if this model turns the setting away.
let thinking: object | null = { thinkingLevel: "low" };

type Reply = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
};

// temperature: 0 writes down the same thing every time, which is wanted, but for some recordings that
// same thing is an answer that never ends (seen 2026-11-23: one 3 s clip timed out on every try while
// others took 3 s), so a second try is given a little freedom. maxTokens: room for the thoughts and the
// answer together; a short clip given little room fails fast instead of running to the timeout.
// place: which Vertex location answers. A request to the global one now and then gets no answer at all
// until its timeout (measured 2026-11-23: about one in three, whatever the recording, and two sent
// together both hung), so a second try goes to Tokyo, where the app runs, instead of the same door.
// place "studio": the same model through Google AI Studio (GEMINI_API_KEY) instead of Vertex. On
// 2026-12-05 two 会話 recordings got no answer from Vertex on any try, global and Tokyo alike, while
// the same app answered in 1.8 s three minutes later: a door outside Vertex is the last try.
type Gen = { temperature?: number; maxTokens?: number; place?: string };
const studio = () => (geminiConfigured() ? "studio" : null);
// Given up (and not asked again) if the model isn't served there.
let tokyo: string | null = "asia-northeast1";
const urlOf = (project: string, place: string) =>
  `https://${place === "global" ? "" : `${place}-`}aiplatform.googleapis.com/v1/projects/${project}/locations/${place}/publishers/google/models/${MODEL}:generateContent`;

async function ask<T>(parts: object[], schema: object, timeoutMs: number, gen: Gen = {}): Promise<T> {
  const viaStudio = gen.place === "studio";
  const { project, token } = viaStudio ? { project: "", token: "" } : await vertexAccess();
  let url = viaStudio
    ? `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`
    : urlOf(project, gen.place ?? "global");
  const send = (t: object | null) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(viaStudio ? { "x-goog-api-key": apiKey() } : { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: gen.temperature ?? 0,
          maxOutputTokens: gen.maxTokens ?? 4096,
          responseMimeType: "application/json",
          responseSchema: schema,
          ...(t && { thinkingConfig: t }),
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  let res = await send(thinking);
  if (gen.place && gen.place !== "global" && !viaStudio && !res.ok && res.status !== 429) {
    console.warn(`Gemini hear: ${gen.place} refused (${res.status}), back to global: ${(await res.text()).slice(0, 200)}`);
    tokyo = null;
    url = urlOf(project, "global");
    res = await send(thinking);
  }
  // "Resource exhausted": Vertex's shared capacity for the model is busy for a moment (seen on
  // production when a telling of nine pieces went out at once). Waiting a little is enough.
  for (let i = 0; res.status === 429 && i < 3; i++) {
    console.warn(`Gemini hear: 429, waiting (${i + 1})`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** i + Math.random() * 500));
    res = await send(thinking);
  }
  if (res.status === 400 && thinking) {
    console.warn(`Gemini hear: thinking setting refused: ${(await res.text()).slice(0, 200)}`);
    thinking = null;
    res = await send(null);
  }
  if (!res.ok) throw new Error(`Gemini hear${viaStudio ? " (studio)" : ""} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const reply = (await res.json()) as Reply;
  const out = (reply.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join("");
  try {
    return JSON.parse(out) as T;
  } catch {
    throw new Error(`Gemini hear: answer cut or not JSON (${reply.candidates?.[0]?.finishReason ?? "?"}, ${out.length} chars): ${out.slice(0, 60)} … ${out.slice(-30)}`);
  }
}

const pieceSchema = {
  type: "OBJECT",
  properties: { text: { type: "STRING" }, kana: { type: "STRING" } },
  required: ["text", "kana"],
};

const PIECE = `日本語学習者の発話の一部分の録音です。学習者の間違いを見つけるための記録なので：
- text：聞こえた音のとおりに一字一句書く。文法や言葉の間違い（時制・活用・助詞など）、言い直し、言いかけ、「えっと」「あの」もそのまま。直したり補ったりしない。聞き取れない音は書かない。
- 無音・雑音・息の音だけで、はっきりした日本語の声がなければ text も kana も空文字。ありそうな文を想像して書かない。
- kana：text の読みを、ひらがな・カタカナ・「ー」だけで、ひと続きに書く（句読点や空白は入れない）。助詞の「は」「へ」「を」は「わ」「え」「お」に変えず、そのまま書く。`;

// Now and then a request hangs until its timeout (a telling of ten pieces failed outright twice in four
// tries). If none has answered `after` ms after the last one went out, another starts alongside (up to
// `tries` in all) and the first answer wins; one that fails is replaced straight away.
// go is told which try it is (0, 1, ...).
function hedged<T>(go: (n: number) => Promise<T>, after: number, tries = 2): Promise<T> {
  return new Promise<T>((ok, fail) => {
    const t0 = Date.now();
    let sent = 0;
    let failed = 0;
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (over || sent >= tries) return;
        console.warn(`hear: no answer after ${Date.now() - t0} ms, try ${sent + 1} alongside`);
        start();
      }, after);
    };
    const start = () => {
      const n = sent++;
      arm();
      go(n).then(
        (v) => {
          if (over) return;
          over = true;
          clearTimeout(timer);
          if (n) console.warn(`hear: try ${n + 1} answered first, ${Date.now() - t0} ms`);
          else if (sent > 1) console.warn(`hear: try 1 answered after all, ${Date.now() - t0} ms`);
          ok(v);
        },
        (e) => {
          if (over) return;
          console.warn(`hear, try ${n + 1} failed:`, e instanceof Error ? e.message : e);
          failed++;
          if (sent < tries) start();
          else if (failed === sent) {
            over = true;
            fail(e);
          }
        },
      );
    };
    start();
  });
}

// timeoutMs: one try's limit; hedgeMs: when another try starts alongside slow ones; maxTokens: room for
// the answer, when the caller knows how long the clip is; tries: how many in all. Try 1 goes to Vertex
// global, try 2 to Vertex Tokyo, try 3 to AI Studio. only: every try through one door (a check).
export function piece(clip: string, mimeType = "audio/mp3", timeoutMs = 25000, hedgeMs = 9000, maxTokens?: number, tries = 2, only?: string): Promise<{ text: string; kana: string }> {
  const parts = [{ text: PIECE }, { inlineData: { mimeType, data: clip } }];
  const door = (n: number) => only ?? (n === 1 && tokyo ? tokyo : n === 2 && studio() ? "studio" : "global");
  return hedged((n) => ask(parts, pieceSchema, timeoutMs, { temperature: n ? 0.4 : 0, maxTokens, place: door(n) }), hedgeMs, tries);
}

// 动词琴: which of these was said? A lone conjugated verb written down freely comes out as whatever is most
// usual (a spoken 飲みない came back as 飲めない, 飲むば as 飲めば, 帰て as 帰って: the very mistakes being
// listened for), so the ear is given what each right and wrong way sounds like and only has to pick.
// how: ways of asking, compared on production (?try=) with recordings of right and wrong forms, since there
// is no key to try them with anywhere else.
const nSchema = { type: "INTEGER" };
const PICKS: { schema: object; ask: string; slow?: boolean }[] = [
  {
    schema: { type: "OBJECT", properties: { heard: { type: "STRING" }, n: nSchema }, required: ["heard", "n"], propertyOrdering: ["heard", "n"] },
    ask: "- heard：動詞の部分を、聞こえた音のとおりにひらがなで書く。直さない。\n- n：いちばん近い候補の番号。",
  },
  {
    schema: { type: "OBJECT", properties: { n: nSchema, heard: { type: "STRING" } }, required: ["n", "heard"], propertyOrdering: ["n", "heard"] },
    ask: "- n：いちばん近い候補の番号。この学習者の活用は半分以上間違っているので、正しい形だと決めつけない。\n- heard：動詞の部分を、聞こえた音のとおりにひらがなで書く。直さない。",
  },
  {
    schema: { type: "OBJECT", properties: { morae: { type: "ARRAY", items: { type: "STRING" } }, n: nSchema }, required: ["morae", "n"], propertyOrdering: ["morae", "n"] },
    ask: "- morae：動詞の部分を一拍ずつ、聞こえた音のとおりにひらがなで並べる（例：「た」「べ」「っ」「て」）。この学習者の活用は半分以上間違っているので、正しい形だと決めつけない。詰まる間があれば「っ」、母音はあ・い・う・え・おのどれかをよく聞く。\n- n：morae にいちばん近い候補の番号。",
  },
];
export async function pickHeard(clip: string, options: string[], how = 0): Promise<{ heard: string; n: number }> {
  const p = PICKS[how % 3] ?? PICKS[0];
  const text = `日本語学習者が動詞をひとつ言った短い録音です。前後に助詞つきの名詞などが付くこともあります。
下の候補は音の書き取りで、活用を間違えた形（実在しない形）も混ざっています。どれが正しい日本語かは関係ありません。間違った形が聞こえたら、直さずにその形を選んでください。
決め手は語尾の直前の一拍（例：のま／のみ／のむ／のめ／のも／のん／のっ／のい）と、小さい「っ」「ん」があるかどうかです。そこをよく聞いてください。
${p.ask}
どの候補とも違う言葉なら n は 0。日本語の声が聞こえなければ -1。
候補：
${options.map((o, i) => `${i + 1}. ${o}`).join("\n")}`;
  const parts = [{ text }, { inlineData: { mimeType: "audio/wav", data: how >= 3 ? slower(clip) : clip } }];
  const door = (n: number) => (n === 1 && tokyo ? tokyo : n === 2 && studio() ? "studio" : "global");
  const r = await hedged((n) => ask<{ heard?: string; morae?: string[]; n: number }>(parts, p.schema, 9000, { temperature: 0, maxTokens: 1000, place: door(n) }), 2200, 3);
  return { heard: r.heard ?? (r.morae ?? []).join(""), n: r.n };
}
// The same samples said to be fewer a second: a third slower, so a short っ is longer to hear.
function slower(clip: string) {
  const b = Buffer.from(clip, "base64");
  const rate = b.readUInt32LE(24);
  b.writeUInt32LE(Math.round(rate * 0.75), 24);
  b.writeUInt32LE(Math.round(rate * 0.75) * 2, 28);
  return b.toString("base64");
}

const styleOf = (id: string) => {
  const p = people.find((x) => x.id === id);
  return p ? `${p.name}。${p.persona.split("話し方：")[1] ?? ""}` : "友達。くだけた話し方";
};

// Pieces of one recording written down, in order: a piece with no answer after 35s (or failed twice) is
// left out ("") unless more than a quarter are missing, then it throws.
export async function hearClips(clips: string[]): Promise<string[]> {
  const pieces: ({ text: string; kana: string } | null)[] = new Array(clips.length).fill(null);
  let next = 0;
  const all = Promise.all(
    Array.from({ length: Math.min(PARALLEL, clips.length) }, async () => {
      while (next < clips.length) {
        const i = next++;
        pieces[i] = await piece(clips[i]).catch((e) => {
          console.warn(`hear piece ${i + 1} left out:`, e);
          return null;
        });
      }
    }),
  );
  await Promise.race([all, new Promise((r) => setTimeout(r, 35000))]);
  const missing = pieces.filter((p) => !p).length;
  if (missing > Math.max(1, Math.floor(clips.length / 4)) || missing === clips.length) {
    throw new Error(`hear: ${missing} of ${clips.length} pieces not written down`);
  }
  return pieces.map((p) => p?.text.trim() ?? "");
}

export async function hearRuns(a: { clips: string[]; listener: string; topic: string; avoid?: string[] }): Promise<Heard> {
  const t0 = Date.now();
  // A piece that still has no answer after 35s (or failed twice) is left out rather than losing the
  // whole telling to Azure; only when more than a quarter are missing does the telling fail.
  const pieces: ({ text: string; kana: string } | null)[] = new Array(a.clips.length).fill(null);
  let next = 0;
  const all = Promise.all(
    Array.from({ length: Math.min(PARALLEL, a.clips.length) }, async () => {
      while (next < a.clips.length) {
        const i = next++;
        pieces[i] = await piece(a.clips[i]).catch((e) => {
          console.warn(`hear piece ${i + 1} left out:`, e);
          return null;
        });
      }
    }),
  );
  await Promise.race([all, new Promise((r) => setTimeout(r, 35000))]);
  const missing = pieces.filter((p) => !p).length;
  if (missing > Math.max(1, Math.floor(a.clips.length / 4)) || missing === a.clips.length) {
    throw new Error(`hear: ${missing} of ${a.clips.length} pieces not written down`);
  }
  const got = pieces.map((p) => p ?? { text: "", kana: "" });
  const t1 = Date.now();
  const read = await retellRead({
    pieces: got.map((p) => p.text),
    topic: a.topic,
    listener: styleOf(a.listener),
    avoid: a.avoid,
  }).catch((e) => {
    console.warn("hear read, Haiku failed:", e);
    return { cut: [] as boolean[], reaction: "", good: "" };
  });
  const runs = got.map((p, i) => ({
    text: p.text,
    kana: p.kana,
    cut: i < got.length - 1 && !!read.cut?.[i],
  }));
  // Only words really said (the model sometimes tidies them up), and not one praised before.
  const plain = (t: string) => t.replace(/[\s、。！？!?,.・「」]/g, "");
  const said = plain(got.map((p) => p.text).join(""));
  const good = (read.good ?? "").trim();
  const ok = good && plain(good).length >= 3 && said.includes(plain(good)) && !a.avoid?.some((x) => plain(x) === plain(good));
  return { runs, reaction: read.reaction ?? "", good: ok ? good : "", ms: [t1 - t0, Date.now() - t1] };
}

export type Help = { said: string; say: string; sure: boolean; options: { ja: string; zh: string }[] };
const helpSchema = {
  type: "OBJECT",
  properties: {
    said: { type: "STRING" },
    say: { type: "STRING" },
    sure: { type: "BOOLEAN" },
    options: { type: "ARRAY", items: { type: "OBJECT", properties: { ja: { type: "STRING" }, zh: { type: "STRING" } }, required: ["ja", "zh"] } },
  },
  required: ["said", "say", "sure", "options"],
};

// 森先生's help, written straight from the learner's last seconds (one call: no separate writing down),
// for the moment they get stuck. Must be quick, so no second try.
export function helpFromAudio(clip: string, c: HelpCtx, timeoutMs = 7000): Promise<Help> {
  return ask<Help>([{ text: helpRules(c, "audio") }, { inlineData: { mimeType: "audio/wav", data: clip } }], helpSchema, timeoutMs);
}
