import "server-only";
import { getJson, setJson } from "@/lib/kv";
import { emptyProgress, mergeProgress, type Item, type Progress } from "@/lib/kintsugi-model";

// The notebook and how far each mistake has come. The sentences are the learner's own life, so they live
// in Redis and never in the repository.
const BOOK = "kintsugi/book";
const PROGRESS = "kintsugi/progress";

export const readBook = async () => (await getJson<Item[]>(BOOK)) ?? [];
export const readKintsugi = async () => (await getJson<Progress>(PROGRESS)) ?? emptyProgress();

// Same id: replaced whole.
export async function putItems(items: Item[], drop: string[] = []) {
  const book = new Map((await readBook()).map((i) => [i.id, i]));
  for (const id of drop) book.delete(id);
  for (const i of items) book.set(i.id, i);
  const all = [...book.values()].sort((a, b) => (a.d === b.d ? a.id.localeCompare(b.id) : a.d.localeCompare(b.d)));
  await setJson(BOOK, all);
  return all;
}

export async function saveProgress(p: Progress) {
  const merged = mergeProgress(await readKintsugi(), p);
  await setJson(PROGRESS, merged);
  return merged;
}
