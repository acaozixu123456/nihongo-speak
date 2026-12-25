import { NextResponse } from "next/server";
import { pickHeard } from "@/lib/gemini-hear";
import { burst, spend, tooMany } from "@/lib/quota";
import { voiced } from "@/lib/stt";
import { hira } from "@/lib/kintsugi-model";
import { FRAMES, VERB, frameAsk, freely, hearings, lineAsk, type Free, type FormId } from "@/lib/verbs-model";

// Was the verb said in the right form? ?v=飲む&f=nai (a sentence pattern) or &l=2 (a line of its story), the
// recording as the body; or with &any=1: which of its forms was it? The ways it can come out are made here from the verb, never taken from the request.
// key: the piano key that gives what was heard, when it is a known slip. none: no voice. other: another word.
export type HeardVerb = { ok: boolean; key: string | null; kana: string; none?: boolean; other?: boolean; ms: number; forms?: FormId[]; ja?: string };

export async function POST(request: Request) {
  const q = new URL(request.url).searchParams;
  const v = VERB.get(q.get("v") ?? "");
  const f = q.get("f");
  const l = Number(q.get("l") ?? -1);
  const a = !v ? null : f && Object.hasOwn(FRAMES, f) ? frameAsk(v, f) : v.story[l] ? lineAsk(v, l) : null;
  const any: Free[] | null = v && q.get("any") ? freely(v) : null;
  if (!a && !any) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const wav = await request.arrayBuffer();
  if (wav.byteLength > 500_000) return NextResponse.json({ error: "录音太长了" }, { status: 413 });
  if (wav.byteLength < 4000 || !voiced(wav)) return NextResponse.json({ ok: false, key: null, kana: "", none: true, ms: 0 } satisfies HeardVerb);
  if (!burst("verbsHear", 60, 60_000) || !(await spend("verbsHear"))) return tooMany();
  const t0 = Date.now();
  // In another order every time, so no place in the list is favoured.
  const all: (ReturnType<typeof hearings>[number] & Partial<Free>)[] = any ? any.map((o) => ({ ...o, key: null })) : hearings(a!);
  const options = all.map((o) => ({ o, r: Math.random() })).sort((x, y) => x.r - y.r).map((x) => x.o);
  try {
    const { heard, n } = await pickHeard(Buffer.from(wav).toString("base64"), options.map((o) => o.kana));
    const kana = hira(heard).replace(/[^ぁ-ゖー]/g, "");
    const ms = Date.now() - t0;
    // What it wrote down is one of the ways itself: that settles it, whatever number came with it.
    const exact = options.find((o) => o.kana === kana);
    const hit = exact ?? options[n - 1];
    if (hit) return NextResponse.json({ ok: hit.ok, key: hit.key, kana: hit.kana, ms, forms: hit.forms, ja: hit.ja } satisfies HeardVerb);
    return NextResponse.json({ ok: false, key: null, kana, ...(n < 0 || !kana ? { none: true } : { other: true }), ms } satisfies HeardVerb);
  } catch (e) {
    console.error("verbs hear:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "没听清，再说一次" }, { status: 502 });
  }
}
