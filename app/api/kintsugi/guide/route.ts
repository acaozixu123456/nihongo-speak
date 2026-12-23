import { guide } from "@/lib/kintsugi-guide";

export function GET() {
  return new Response(guide(), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
