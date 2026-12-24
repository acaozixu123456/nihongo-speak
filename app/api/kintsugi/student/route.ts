import { NextResponse } from "next/server";
import { student } from "@/lib/kintsugi-ai";
import { marksOf } from "@/lib/kintsugi-model";
import { readBook } from "@/lib/kintsugi-store";
import { burst, spend, tooMany } from "@/lib/quota";

export const maxDuration = 60;

// 小林 hears the explanation, says it back, and tries a sentence of their own.
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { id?: unknown; text?: unknown; ok?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 200) : "";
  if (typeof b.id !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!burst("kintsugi", 60, 600_000) || !(await spend("mistakeAsk"))) return tooMany();
  try {
    const it = (await readBook()).find((i) => i.id === b.id);
    if (!it) return NextResponse.json({ error: "找不到这道错题" }, { status: 404 });
    const r = await student(it, text, b.ok === true);
    // The sentence has to be drawable; if its [ ] got lost, 小林's own words still are.
    if (!marksOf(r.right).length) r.right = `[${r.right.replace(/[[\]]/g, "")}]`;
    return NextResponse.json(r);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "小林没回应，再试一次" }, { status: 502 });
  }
}
