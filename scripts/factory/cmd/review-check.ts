// merge-check のレビューの判定。

import { mergeCheck } from "../core/merge-check.ts";
import { commitsAfter } from "./commits-after.ts";
import { loadVerdicts } from "./verdicts.ts";

/** PR の最新のコミットが、Pullfrog の ok の判定を受けているか（取り込みだけのコミットは引き継ぐ） */
export async function reviewCheck(
  n: number,
  headSha: string,
): Promise<ReturnType<typeof mergeCheck>> {
  const verdicts = await loadVerdicts(n);
  const last = verdicts.at(-1)?.commit;
  return mergeCheck({ verdicts, headSha, after: last ? commitsAfter(n, last, headSha) : [] });
}
