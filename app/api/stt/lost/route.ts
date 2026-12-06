import { NextResponse } from "next/server";

// A recording that came out (almost) empty on the phone (components/HoldButton.tsx): what the
// recorder saw is written to the log, to tell a tap too early from a recording iPhone cut short.
export async function POST(request: Request) {
  const text = (await request.text()).slice(0, 1000);
  console.warn("recording lost:", text);
  return NextResponse.json({ ok: true });
}
