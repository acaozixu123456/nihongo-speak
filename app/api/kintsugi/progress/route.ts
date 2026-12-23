import { NextResponse } from "next/server";
import * as z from "zod/v4";
import { saveProgress } from "@/lib/kintsugi-store";
import { storageReady } from "@/lib/store";

const Mark = z.object({
  days: z.array(z.string().max(10)).max(3),
  due: z.string().max(10),
  n: z.number(),
  miss: z.number(),
  used: z.number(),
  met: z.boolean().optional(),
  gap: z.number().optional(),
  at: z.number(),
});
const Body = z.object({
  m: z.record(z.string().max(40), Mark),
  roots: z.record(z.string().max(12), z.object({ met: z.string().max(10), last: z.string().max(10), at: z.number() })),
  log: z.record(z.string().max(10), z.object({ cards: z.number(), right: z.number(), gold: z.number() })),
  rush: z.number().optional(),
  intro: z.number().optional(),
});

export async function PUT(request: Request) {
  if (!storageReady()) return NextResponse.json({ error: "storage not set up" }, { status: 503 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    return NextResponse.json(await saveProgress(body.data));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "sync failed" }, { status: 502 });
  }
}
