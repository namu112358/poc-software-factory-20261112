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
 * - 同じコミットに複数あれば、最後に完了したものだけ（指摘を直して付け直された判定が、前の判定を打ち消す）。
 * - Pullfrog は、判定の無い新しいコミットに、前の changes を引き継いだ判定を付ける。これも changes の 1 回に数える。
 */
export function pullfrogVerdicts(runs: ApprovalRun[]): Verdict[] {
  const byCommit = new Map<string, ApprovalRun>();
  const done = runs.filter(
    (r) =>
      r.app?.slug === APPROVAL_APP &&
      (r.name === undefined || r.name === APPROVAL_CHECK) &&
      r.status === "completed" &&
      r.completed_at !== null,
  );
  for (const r of done.sort(byCompletion)) byCommit.set(r.head_sha, r);
  return [...byCommit.values()].sort(byCompletion).map((r) => ({
    verdict: r.conclusion === "success" ? "ok" : "changes",
    commit: r.head_sha,
  }));
}

function byCompletion(a: ApprovalRun, b: ApprovalRun): number {
  const at = (a.completed_at ?? "").localeCompare(b.completed_at ?? "");
  return at !== 0 ? at : a.id - b.id;
}
