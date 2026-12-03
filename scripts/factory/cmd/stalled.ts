// `claim.ts stalled --role dispatch|patrol`: 止まった実装・PR の片付け（actions に、そのまま行う操作。unknown は 1 分後にもう一度）。

import { CI_CHECKS, combineChecks, type CheckState } from "../core/checks.ts";
import { START_LABELS, normalizeLabel } from "../core/labels.ts";
import { TRUSTED_ASSOCIATIONS, isOwnClaudePr } from "../core/repo.ts";
import {
  stalledActions,
  stalledLoadPlan,
  type StalledIssue,
  type StalledPr,
} from "../core/stalled.ts";
import { commitsAfter } from "./commits-after.ts";
import {
  REPO,
  get,
  getAll,
  issueOf,
  mySession,
  type RawIssue,
  type RawPull,
  type RawTrustedComment,
} from "./github.ts";
import { COMMIT_MARK_RE } from "./review-marks.ts";

type IssueWithUpdate = RawIssue & { updated_at: string };
type CheckRun = { status: string; conclusion: string | null; started_at: string };
/** PR ごとに読み足すもの（stalledLoadPlan に従って読む。読まなかったものは、無いときの値のまま） */
type PrDetails = Pick<
  StalledPr,
  "readyAt" | "appCheck" | "reviews" | "after" | "priorMarks" | "bodyCheck" | "mergifyTimeout"
>;

const normalizedLabels = (raw: { labels?: { name: string }[] }) =>
  (raw.labels ?? []).map((l) => normalizeLabel(l.name));

/** 判定に使う Issue を集める: 開いていて作業中の印が付いた Issue と、PR（claude/issue-<番号>）の Issue */
async function loadIssues(list: RawPull[]): Promise<Map<number, StalledIssue>> {
  const issues = new Map<number, StalledIssue>();
  const addIssue = (raw: { number: number; labels?: { name: string }[]; updated_at?: string }) =>
    issues.set(raw.number, {
      number: raw.number,
      labels: normalizedLabels(raw),
      updatedAt: raw.updated_at ?? "",
    });
  for (const label of START_LABELS) {
    const labeled = await getAll<IssueWithUpdate>(
      `/repos/${REPO}/issues?state=open&labels=${encodeURIComponent(label)}`,
    );
    for (const i of labeled.filter((x) => !x.pull_request)) addIssue(i);
  }
  for (const p of list) {
    const no = issueOf(p.head.ref);
    if (Number.isInteger(no) && !issues.has(no)) {
      const { status, data } = await get<IssueWithUpdate>(`/repos/${REPO}/issues/${no}`);
      if (status !== 404) addIssue(data);
    }
  }
  return issues;
}

/** 割り当て・巡回がこれまでに書いた処置の印（書き込み権限のある人のコメントだけ） */
async function loadPriorMarks(n: number): Promise<StalledPr["priorMarks"]> {
  const comments = (await getAll<RawTrustedComment>(`/repos/${REPO}/issues/${n}/comments`)).filter(
    (c) => TRUSTED_ASSOCIATIONS.includes(c.author_association),
  );
  return comments
    .map((c) => /factory:(?:dispatch|patrol) action=([\w-]+) commit=([0-9a-f]+)/.exec(c.body ?? ""))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ action: m[1], commit: m[2] }));
}

/** 書き込み権限のある人のレビューの印（古い順）と、最新のレビュー・最新の ok のコミットより後のコミット */
async function loadReviews(
  n: number,
  headSha: string,
): Promise<Pick<StalledPr, "reviews" | "after">> {
  const reviews = (
    await getAll<{ body: string | null; submitted_at: string; author_association: string }>(
      `/repos/${REPO}/pulls/${n}/reviews`,
    )
  )
    .sort((a, b) => (a.submitted_at < b.submitted_at ? -1 : 1))
    .filter((r) => TRUSTED_ASSOCIATIONS.includes(r.author_association))
    .map((r) => COMMIT_MARK_RE.exec(r.body ?? ""))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ verdict: m[1], commit: m[2] }));
  const after: StalledPr["after"] = {};
  for (const commit of new Set([
    reviews.at(-1)?.commit,
    reviews.filter((r) => r.verdict === "ok").at(-1)?.commit,
  ])) {
    if (commit) after[commit] = commitsAfter(n, commit, headSha);
  }
  return { reviews, after };
}

/** 最後に Ready になった時刻（timeline の ready_for_review。無ければ PR を作った時刻） */
async function loadReadyAt(n: number, createdAt: string): Promise<string> {
  const tl = await getAll<{ event: string; created_at: string }>(
    `/repos/${REPO}/issues/${n}/timeline`,
  );
  return tl.filter((e) => e.event === "ready_for_review").at(-1)?.created_at ?? createdAt;
}

/** チェックの最新の実行の状態 */
function runState(latest: CheckRun | undefined): CheckState {
  if (!latest) return "none";
  if (latest.status !== "completed") return "pending";
  return latest.conclusion === "success" ? "success" : "failure";
}

/** コミットの、名前で指定したチェックの最新の実行の状態 */
async function loadCheckState(sha: string, name: string): Promise<CheckState> {
  const runs =
    (
      await get<{ check_runs: CheckRun[] }>(
        `/repos/${REPO}/commits/${sha}/check-runs?check_name=${name}&per_page=100`,
      )
    ).data.check_runs ?? [];
  return runState(runs.sort((a, b) => (a.started_at < b.started_at ? -1 : 1)).at(-1));
}

/** Mergify が時間切れ（CHECKS_TIMEOUT）でキューから外した時刻。その状況のコメントが無ければ null */
async function loadMergifyTimeout(n: number): Promise<StalledPr["mergifyTimeout"]> {
  const comments = await getAll<RawTrustedComment>(`/repos/${REPO}/issues/${n}/comments`);
  // Mergify のボットの状況のコメントだけを読む（ほかの人が同じ文字を書いても、判定に使わない）
  const m = comments
    .filter(
      (c) =>
        c.user?.login === "mergify[bot]" &&
        /dequeue_reason[\s\S]{0,300}?CHECKS_TIMEOUT/.test(c.body ?? ""),
    )
    .at(-1);
  return m ? { at: m.updated_at } : null;
}

/** 最新のコミットの CI・PR 本文の検査と、キューから外れた PR の Mergify の状況 */
async function loadChecks(
  n: number,
  headSha: string,
  labels: string[],
): Promise<Pick<StalledPr, "appCheck" | "bodyCheck" | "mergifyTimeout">> {
  const appCheck = combineChecks(
    await Promise.all(CI_CHECKS.map((name) => loadCheckState(headSha, name))),
  );
  const bodyCheck = await loadCheckState(headSha, "pr-body-check");
  const dequeued = labels.some((l) => l === "merge:dequeued" || l === "dequeued");
  return { appCheck, bodyCheck, mergifyTimeout: dequeued ? await loadMergifyTimeout(n) : null };
}

/** PR ごとに読み足す（何を読むかは stalledLoadPlan）。読めなければ例外（呼び出し側が unknown に入れる） */
async function loadPrDetails(
  full: RawPull,
  own: boolean,
  labels: string[],
  mergeable: boolean | null,
): Promise<PrDetails> {
  const n = full.number;
  const details: PrDetails = {
    readyAt: null,
    appCheck: "none",
    reviews: [],
    after: {},
    priorMarks: [],
    bodyCheck: "none",
    mergifyTimeout: null,
  };
  if (mergeable !== null) details.priorMarks = await loadPriorMarks(n);
  const plan = stalledLoadPlan({ own, mergeable, draft: full.draft });
  if (plan.reviews) Object.assign(details, await loadReviews(n, full.head.sha));
  if (plan.readyAt) details.readyAt = await loadReadyAt(n, full.created_at);
  if (plan.checks) Object.assign(details, await loadChecks(n, full.head.sha, labels));
  return details;
}

/** 開いている claude/ の PR を、判定の入力の形にする。読めなかった PR は unknown に入れる */
async function loadPrs(
  list: RawPull[],
): Promise<{ prs: StalledPr[]; unknown: { pr: number; reason: string }[] }> {
  const prs: StalledPr[] = [];
  const unknown: { pr: number; reason: string }[] = [];
  for (const p of list) {
    const n = p.number;
    const own = Number.isInteger(issueOf(p.head.ref));
    const full = (await get<RawPull>(`/repos/${REPO}/pulls/${n}`)).data; // 一覧には mergeable が入らない
    const labels = normalizedLabels(full);
    const mergeable = full.mergeable ?? null;
    let details: PrDetails;
    try {
      details = await loadPrDetails(full, own, labels, mergeable);
    } catch (e) {
      unknown.push({ pr: n, reason: e instanceof Error ? e.message : String(e) });
      continue;
    }
    prs.push({
      number: n,
      headRef: full.head.ref,
      headSha: full.head.sha,
      draft: full.draft,
      mergeable,
      labels,
      updatedAt: full.updated_at,
      ...details,
    });
  }
  return { prs, unknown };
}

/** 閉じた Issue（更新の新しい順に 100 件）のうち、作業中の印が残っているもの */
async function loadClosedStarted(): Promise<{ number: number; labels: string[] }[]> {
  const closed = (
    await get<IssueWithUpdate[]>(
      `/repos/${REPO}/issues?state=closed&per_page=100&sort=updated&direction=desc`,
    )
  ).data.filter((i) => !i.pull_request);
  return closed
    .map((i) => ({ number: i.number, labels: normalizedLabels(i) }))
    .filter((i) => i.labels.some((l) => START_LABELS.includes(l)));
}

/** 止まった実装・PR の判定の入力を GitHub と git から集める（読むだけ） */
async function loadStalled(role: string) {
  const list = (await getAll<RawPull>(`/repos/${REPO}/pulls?state=open`)).filter((p) =>
    isOwnClaudePr(p, REPO),
  );
  const issues = await loadIssues(list);
  const { prs, unknown } = await loadPrs(list);
  const closedStarted = await loadClosedStarted();
  const sessionId = mySession();
  const r = stalledActions({
    role,
    now: new Date().toISOString(),
    sessionUrl: sessionId ? `https://claude.ai/code/${sessionId}` : null,
    prs,
    issues: [...issues.values()],
    closedStarted,
  });
  return { ...r, unknown: [...r.unknown, ...unknown] };
}

export async function runStalled(role: string | undefined) {
  if (role !== "dispatch" && role !== "patrol")
    throw new Error("--role dispatch か --role patrol を指定する");
  return loadStalled(role);
}
