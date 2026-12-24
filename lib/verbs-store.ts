import "server-only";
import { getJson, setJson } from "@/lib/kv";
import { emptyVerbs, mergeVerbs, type VerbsProgress } from "@/lib/verbs-model";

// 动词琴: how fast each ending comes and when each verb is due, so a new phone goes on where the old one was.
const KEY = "verbs/progress";
export const readVerbs = async () => (await getJson<VerbsProgress>(KEY)) ?? emptyVerbs();
export async function saveVerbs(p: VerbsProgress) {
  const merged = mergeVerbs(await readVerbs(), p);
  await setJson(KEY, merged);
  return merged;
}
