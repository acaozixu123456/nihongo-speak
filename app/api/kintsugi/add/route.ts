import { NextResponse } from "next/server";
import { mistakes } from "@/lib/kintsugi-ai";
import { jstToday } from "@/lib/kintsugi-model";
import { putItems } from "@/lib/kintsugi-store";
import { refund, spend, tooMany } from "@/lib/quota";
import { storageReady } from "@/lib/store";

export const maxDuration = 120;

// ＋: a sentence that went wrong, straight into the notebook.
export async function POST(request: Request) {
  if (!storageReady()) return NextResponse.json({ error: "storage not set up" }, { status: 503 });
  const b = (await request.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 400) : "";
  if (!/[぀-ヿ一-龯]/.test(text)) return NextResponse.json({ error: "写下那句日语" }, { status: 400 });
  if (!(await spend("mistake"))) return tooMany();
  try {
    const stamp = Date.now().toString(36);
    const r = await mistakes(text, jstToday(), (k) => `a${stamp}${k || ""}`);
    if (r.items.length) await putItems(r.items);
    return NextResponse.json(r);
  } catch (e) {
    console.error(e);
    await refund("mistake");
    return NextResponse.json({ error: e instanceof Error && /[一-龯]/.test(e.message) ? e.message : "AI 没回应，再试一次" }, { status: 502 });
  }
}
