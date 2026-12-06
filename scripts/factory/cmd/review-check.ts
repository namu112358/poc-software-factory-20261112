// merge-check・review-status に共通のレビューの判定（人の merge-check と自動の判定が食い違わないよう、1 か所にする）。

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
