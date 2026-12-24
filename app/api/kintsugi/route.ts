import { NextResponse } from "next/server";
import { parseBook } from "@/lib/kintsugi-model";
import { putItems, readBook, readKintsugi } from "@/lib/kintsugi-store";
import { storageReady } from "@/lib/store";

const off = () => NextResponse.json({ error: "storage not set up" }, { status: 503 });

export async function GET() {
  if (!storageReady()) return off();
  try {
    const [items, progress] = await Promise.all([readBook(), readKintsugi()]);
    return NextResponse.json({ items, progress }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "读不到错题本，再试一次" }, { status: 502 });
  }
}

// The daily job (and nobody's browser) writes mistakes here, in the text format of /api/kintsugi/guide.
// Nothing is saved while any block has an error; the errors come back to be fixed.
export async function POST(request: Request) {
  if (!request.headers.get("user-agent")?.includes("vercel-cron")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!storageReady()) return off();
  const body = (await request.json().catch(() => ({}))) as { text?: unknown; drop?: unknown };
  const { items, errors } = parseBook(typeof body.text === "string" ? body.text : "");
  const drop = Array.isArray(body.drop) ? body.drop.filter((s): s is string => typeof s === "string") : [];
  if (errors.length) return NextResponse.json({ errors }, { status: 400 });
  if (!items.length && !drop.length) return NextResponse.json({ error: "nothing to save" }, { status: 400 });
  const all = await putItems(items, drop);
  return NextResponse.json({ saved: items.map((i) => i.id), total: all.length });
}
