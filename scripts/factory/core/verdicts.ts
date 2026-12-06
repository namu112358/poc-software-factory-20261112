export const APPROVAL_CHECK = "pullfrog-approval";

export const APPROVAL_APP = "pullfrog";

export type Verdict = { verdict: "ok" | "changes"; commit: string };

export type ApprovalRun = {
  id: number;
  head_sha: string;
  name?: string;
  status: string;
  conclusion: string | null;
  completed_at: string | null;
  app?: { slug?: string } | null;
};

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
