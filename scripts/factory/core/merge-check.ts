// merge:requested を付けてよいかのレビューの判定（`claim.ts merge-check`。review-status も同じ判定を使う）。

import { sameCommit } from "./commits.ts";
import type { Verdict } from "./verdicts.ts";

/**
 * merge:requested を付けてよいか（#293）。Pullfrog の最新の判定が ok で、そのコミットより後のコミットが
 * すべて「取り込みだけのコミット」（git show --remerge-diff の差分が空のマージ）なら ok。
 * verdicts は Pullfrog の判定（古い順。コミットごとに最新の 1 つ。core/verdicts.ts の pullfrogVerdicts）。
 * after は、判定のコミットより後のコミット（first-parent）。null は、判定のコミットが PR の履歴に無いとき。
 */
export function mergeCheck(args: {
  verdicts: Verdict[];
  headSha: string;
  after: { sha: string; mergeOnly: boolean }[] | null;
}): { ok: boolean; reason: string; review: Verdict | null } {
  const review = args.verdicts.at(-1) ?? null;
  if (!review)
    return {
      ok: false,
      reason:
        "Pullfrog の判定（pullfrog-approval）が 1 つも無い。Pullfrog のレビューを待つ（Ready のまま動かなければ、PR を draft にして Ready に戻す）。",
      review: null,
    };
  if (review.verdict !== "ok")
    return {
      ok: false,
      reason: `Pullfrog の最新の判定（${review.commit.slice(0, 7)}）が ok でない。指摘を直して ok になるまで付けない。`,
      review,
    };
  if (sameCommit(args.headSha, review.commit))
    return { ok: true, reason: "最新のコミットが Pullfrog の ok の判定を受けている。", review };
  if (args.after === null)
    return {
      ok: false,
      reason: `判定のコミット ${review.commit.slice(0, 7)} が PR の履歴に見つからない。Pullfrog のレビューを待つ。`,
      review,
    };
  const changed = args.after.filter((c) => !c.mergeOnly).map((c) => c.sha.slice(0, 7));
  if (changed.length > 0)
    return {
      ok: false,
      reason: `ok の判定の後に中身の変わるコミット（${changed.join("、")}）がある。Pullfrog の再レビューを待つ。`,
      review,
    };
  return { ok: true, reason: "ok の判定の後は、取り込みだけのコミットだけ。", review };
}
