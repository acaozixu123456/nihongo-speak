import { NextResponse } from "next/server";
import * as z from "zod/v4";
import { storageReady } from "@/lib/store";
import { readVerbs, saveVerbs } from "@/lib/verbs-store";

const day = z.string().max(10);
const State = z.object({ days: z.number(), last: day, due: day, n: z.number(), miss: z.number(), story: z.boolean().optional(), at: z.number() });
const Cell = z.object({ ms: z.number(), n: z.number(), ok: z.number(), run: z.number(), at: z.number() });
const Body = z.object({
  v: z.record(z.string().max(12), State),
  c: z.record(z.string().max(12), Cell),
  log: z.record(day, z.object({ n: z.number(), ok: z.number(), fast: z.number(), ms: z.number() })),
  best: z.number().optional(),
  dragons: z.number().optional(),
  tune: z.number().optional(),
  scale: z.object({ f: z.string().max(6), at: z.number() }).optional(),
  g: z.record(z.string().max(12), z.number().int().min(0).max(65535)).optional(),
  fire: z.record(z.string().max(12), z.number().min(0)).optional(),
  said: z.record(day, z.record(z.string().max(12), z.number().int().min(0).max(65535))).optional(),
  sail: z.number().min(0).optional(),
  rides: z.number().int().min(0).max(65535).optional(),
});
const off = () => NextResponse.json({ error: "storage not set up" }, { status: 503 });

export async function GET() {
  if (!storageReady()) return off();
  try {
    return NextResponse.json(await readVerbs(), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "sync failed" }, { status: 502 });
  }
}

export async function PUT(request: Request) {
  if (!storageReady()) return off();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    return NextResponse.json(await saveVerbs(body.data));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "sync failed" }, { status: 502 });
  }
}
