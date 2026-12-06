/** レビューの判定を表すチェックの名前（Pullfrog が、レビューしたコミットに付ける） */
export const APPROVAL_CHECK = "pullfrog-approval";

/** そのチェックを付けてよいアプリ（GitHub App の slug）。ほかのアプリ・GitHub Actions が同じ名前のチェックを付けても、判定に使わない */
export const APPROVAL_APP = "pullfrog";

/** レビューの判定（ok か changes と、判定したコミット） */
export type Verdict = { verdict: "ok" | "changes"; commit: string };

/** 判定の材料にする、チェックの実行（check-runs の API の 1 件） */
export type ApprovalRun = {
  id: number;
  head_sha: string;
  name?: string;
  status: string;
  conclusion: string | null;
  completed_at: string | null;
  app?: { slug?: string } | null;
};

/**
 * Pullfrog の承認のチェック（pullfrog-approval）を、レビューの判定の並び（古い順）にする。
 * - Pullfrog のアプリが付けた、完了したものだけを数える。結論が success なら ok、それ以外（failure など）は changes。
 * - 1 つのコミットに 1 つの判定。並びの位置は、そのコミットで最後に完了したもの。
 * - 同じコミットに 1 つでも success 以外があれば、後から success が付いても changes のまま（安全側）。
 *   指摘を直すと新しいコミットになるので、同じコミットへの success で changes を打ち消す必要は無い。
 *   打ち消せると、中身を変えずにレビューを何度もやり直して、承認が出るまで回せてしまう。
 * - Pullfrog は、判定の無い新しいコミットに、前の changes を引き継いだ判定を付ける。これも changes の 1 回に数える。
 */
export function pullfrogVerdicts(runs: ApprovalRun[]): Verdict[] {
  const latest = new Map<string, ApprovalRun>();
  const rejected = new Set<string>();
  const done = runs.filter(
    (r) =>
      r.app?.slug === APPROVAL_APP &&
      (r.name === undefined || r.name === APPROVAL_CHECK) &&
      r.status === "completed" &&
      r.completed_at !== null,
  );
  for (const r of done.sort(byCompletion)) {
    latest.set(r.head_sha, r);
    if (r.conclusion !== "success") rejected.add(r.head_sha);
  }
  return [...latest.values()].sort(byCompletion).map((r) => ({
    verdict: rejected.has(r.head_sha) ? "changes" : "ok",
    commit: r.head_sha,
  }));
}

function byCompletion(a: ApprovalRun, b: ApprovalRun): number {
  const at = (a.completed_at ?? "").localeCompare(b.completed_at ?? "");
  return at !== 0 ? at : a.id - b.id;
}
