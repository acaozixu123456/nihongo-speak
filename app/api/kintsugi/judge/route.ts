import { NextResponse } from "next/server";
import { judgeOwn, judgeSay } from "@/lib/kintsugi-ai";
import { answerOf, plain } from "@/lib/kintsugi-model";
import { readBook } from "@/lib/kintsugi-store";
import { burst, spend, tooMany } from "@/lib/quota";

export const maxDuration = 60;

// A sentence that isn't simply the expected one: does it use the point rightly, and does it work?
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { id?: unknown; say?: unknown; said?: unknown };
  const said = typeof b.said === "string" ? b.said.trim().slice(0, 200) : "";
  if (!said || typeof b.id !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!burst("kintsugi", 60, 600_000) || !(await spend("mistakeAsk"))) return tooMany();
  try {
    const it = (await readBook()).find((i) => i.id === b.id);
    if (!it) return NextResponse.json({ error: "找不到这道错题" }, { status: 404 });
    const say = typeof b.say === "number" ? it.says[b.say] : undefined;
    return NextResponse.json(say ? await judgeSay(it, say.zh, plain(answerOf(say.ja)), said) : await judgeOwn(it, said));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "AI 没回应，再试一次" }, { status: 502 });
  }
}
