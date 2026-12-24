"use client";

// 动词琴's one number for the link on 说, from what the phone kept, without loading its verbs.
export function verbSpeed(): number | null {
  try {
    const p = JSON.parse(localStorage.getItem("verbs:progress") ?? "null") as { c?: Record<string, { ms: number; ok: number }> } | null;
    const ms = Object.values(p?.c ?? {}).filter((c) => c.ok && c.ms).map((c) => c.ms);
    return ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : null;
  } catch {
    return null;
  }
}
