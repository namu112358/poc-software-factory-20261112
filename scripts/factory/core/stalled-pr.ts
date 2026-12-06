// 止まった PR の判定の 1 行ずつ（`claim.ts stalled` の行 1〜9。表は dispatch.md・patrol.md）。GitHub には書かない。
// PR ごとの材料（PrContext）から、当てはまる処置を 1 つだけ返す。PR・Issue の集め方と、PR の無い Issue の行は stalled.ts。

import { sameCommit } from "./commits.ts";
import { LABEL, START_LABELS } from "./labels.ts";
import { stalledComment } from "./marks.ts";
import type { StalledAction, StalledIssue, StalledPr } from "./stalled.ts";

export const minutesSince = (at: string, now: string) =>
  (new Date(now).getTime() - new Date(at).getTime()) / 60000;

/** 最新のコミットが、ok のレビューを受けているか、その後が取り込みだけのコミットだけか（merge-check の ok と同じ見方） */
function okCoversHead(pr: StalledPr): boolean {
  const ok = pr.reviews.filter((r) => r.verdict === "ok").at(-1);
  if (!ok) return false;
  if (sameCommit(pr.headSha, ok.commit)) return true;
  const after = pr.after[ok.commit];
  return after != null && after.every((c) => c.mergeOnly);
}

/** 最新のレビューより後に、取り込みだけでないコミットがあるか（レビューが無ければ true）。履歴に見つからなければ true */
function changedAfterLatestReview(pr: StalledPr): boolean {
  const last = pr.reviews.at(-1);
  if (!last) return true;
  if (sameCommit(pr.headSha, last.commit)) return false;
  const after = pr.after[last.commit];
  return after == null || after.some((c) => !c.mergeOnly);
}

/** 人を待っている印（PR の Issue に付いていれば、その PR・Issue は対象外） */
export const HUMAN_WAITING: readonly string[] = [
  LABEL.blockedQuestion,
  LABEL.needsHuman,
  LABEL.epic,
];
export const startOf = (labels: string[]) => START_LABELS.filter((l) => labels.includes(l));

/** 1 つの PR を判定するための材料 */
export type PrContext = {
  role: string;
  now: string;
  sessionUrl: string | null;
  pr: StalledPr;
  /** PR の Issue（claude/issue-<番号> の Issue が入力にあるとき） */
  issue: StalledIssue | undefined;
  /** ブランチが claude/issue-<番号> か */
  hasIssueBranch: boolean;
  /** PR と Issue のうち、後に動いたほうからの分 */
  idle: number;
  /** Issue に付いている作業中の印 */
  started: string[];
};
/** PR への処置のうち、行ごとに違う所 */
type PrActionPart = Partial<StalledAction> & { action: string; comment: string | null };

/** PR への処置（ラベル・draft・Issue は、指定が無ければ変えない） */
function prAction(pr: StalledPr, part: PrActionPart): StalledAction {
  return {
    target: "pr",
    number: pr.number,
    removeLabels: [],
    addLabels: [],
    issue: null,
    draft: null,
    ...part,
  };
}

/** PR を人に回す処置（withCommit なら、印に最新のコミットを書く） */
function toHuman(ctx: PrContext, action: string, text: string, withCommit = false): StalledAction {
  return prAction(ctx.pr, {
    action,
    addLabels: [LABEL.needsHuman],
    comment: stalledComment(
      ctx.role,
      action,
      text,
      ctx.sessionUrl,
      withCommit ? ctx.pr.headSha.slice(0, 7) : undefined,
    ),
  });
}

/** 同じコミットに同じ処置を 2 回しない。2 回目は draft の切り替えをせず、人に回す */
function once(
  ctx: PrContext,
  part: Partial<StalledAction> & { action: string },
  text: string,
): StalledAction {
  const { pr, role, sessionUrl } = ctx;
  const sha7 = pr.headSha.slice(0, 7);
  if (pr.priorMarks.some((m) => m.action === part.action && sameCommit(m.commit, pr.headSha)))
    return prAction(pr, {
      action: part.action,
      addLabels: [LABEL.needsHuman],
      comment: stalledComment(
        role,
        `${part.action}-repeat`,
        `同じ処置（${part.action}）を同じコミットに 2 回しても動かないので、人に回す。`,
        sessionUrl,
        sha7,
      ),
    });
  return prAction(pr, {
    ...part,
    comment: stalledComment(role, part.action, text, sessionUrl, sha7),
  });
}

/** Issue の作業中の印を外して、人に回す処置 */
export function stopIssue(
  issue: { number: number },
  started: string[],
  comment: string | null,
): StalledAction {
  return {
    target: "issue",
    number: issue.number,
    action: "stalled",
    removeLabels: started,
    addLabels: [LABEL.needsHuman],
    draft: null,
    issue: null,
    comment,
  };
}

/** 1・2: Ready の PR が衝突している（直す役は無いので、人に回す） */
function conflict(ctx: PrContext): StalledAction | null {
  if (ctx.pr.draft || ctx.pr.mergeable !== false) return null;
  return toHuman(
    ctx,
    "conflict",
    "`main` と衝突しているので、人に回す。人が直すか、PR のコメントで `@pullfrog` に衝突の解消を頼む。",
    true,
  );
}

/** 1・2: draft の PR が衝突したまま止まっている */
function conflictKick(ctx: PrContext): StalledAction | null {
  if (!(ctx.pr.draft && ctx.pr.mergeable === false && ctx.idle >= 30)) return null;
  return toHuman(ctx, "conflict-stuck", "衝突したまま止まっているので、人に回す。", true);
}

/** 3: レビューが動かなかった（claude/ のすべての PR。レビューの起動の取りこぼしは、出したセッションでは気づきにくい。#482・#518） */
function rereview(ctx: PrContext): StalledAction | null {
  const { pr, now } = ctx;
  if (pr.draft || pr.reviews.some((r) => sameCommit(r.commit, pr.headSha))) return null;
  if (okCoversHead(pr) || !pr.readyAt || !(minutesSince(pr.readyAt, now) >= 10)) return null;
  return once(
    ctx,
    { action: "rereview", draft: "draft-then-ready" },
    "Pullfrog のレビューが動かなかったので、draft にして Ready に戻した。",
  );
}

/** 4: Pullfrog の必須の指摘が直されないまま（直す役は無いので、人に回す） */
function changesStuck(ctx: PrContext): StalledAction | null {
  const { pr, idle } = ctx;
  const latest = pr.reviews.at(-1);
  const stuck =
    latest?.verdict === "changes" && sameCommit(latest.commit, pr.headSha) && idle >= 30;
  if (!stuck) return null;
  return toHuman(
    ctx,
    "changes-stuck",
    "Pullfrog の必須の指摘（P0・P1）が直されないまま止まっているので、人に回す。レビューの「Fix all」を押すか、直して push する。",
  );
}

/** 5: CI が通ったまま止まった draft */
function readyStalled(ctx: PrContext): StalledAction | null {
  const { pr, issue, started, idle } = ctx;
  if (!pr.draft || pr.appCheck !== "success" || !changedAfterLatestReview(pr)) return null;
  if (pr.mergeable !== true || !(idle >= 15)) return null;
  return once(
    ctx,
    {
      action: "ready-stalled",
      draft: "to-ready",
      issue:
        issue && started.length
          ? { number: issue.number, removeLabels: started, addLabels: [] }
          : null,
    },
    "CI が通ったまま止まっていたので Ready にした（Pullfrog がレビューする）。",
  );
}

/** 6・7: 作業中の印が付いたまま止まった Issue */
function stalledIssue(ctx: PrContext): StalledAction | null {
  const { pr, issue, started, idle } = ctx;
  if (!(issue && started.length && pr.draft)) return null;
  const note = (text: string) => stalledComment(ctx.role, "stalled", text, ctx.sessionUrl);
  if (pr.appCheck === "failure" && idle >= 30)
    return stopIssue(issue, started, note("CI が落ちたまま 30 分動きが無いので、人に回す。"));
  if (idle >= 60) return stopIssue(issue, started, note("60 分動きが無いので、人に回す。"));
  return null;
}

/** 8: 作業中の印が無く、CI が通らないまま止まった draft */
function stalledCi(ctx: PrContext): StalledAction | null {
  const { pr, started, idle } = ctx;
  if (!(pr.draft && pr.appCheck !== "success" && started.length === 0 && idle >= 60)) return null;
  return toHuman(ctx, "stalled-ci", "CI が通らないまま止まっているので、人に回す。");
}

/**
 * 9: Mergify の時間切れで外れ、その後 CI も レビューも通っている。
 * merge:requested で入った PR も、レビューの status で自動で入った PR も同じ（Mergify は、キューに入っていた PR にだけ dequeued を付ける）
 */
function checksTimeout(ctx: PrContext): StalledAction | null {
  const { pr, now } = ctx;
  const dequeued = pr.labels.some((l) => l === "merge:dequeued" || l === "dequeued");
  if (!dequeued || !pr.mergifyTimeout || !(minutesSince(pr.mergifyTimeout.at, now) >= 5))
    return null;
  if (pr.appCheck !== "success" || pr.bodyCheck !== "success" || !okCoversHead(pr)) return null;
  return toHuman(
    ctx,
    "checks-timeout",
    "Mergify の時間切れでキューから外れた。その後 CI は成功し、レビューも ok。人が `merge:requested` を付ける（付いていれば外して付け直す）と入り直す。",
  );
}

/** claude/issue- の PR で、衝突（Ready）の次に見る行。上から順に、最初に当たった 1 つだけ */
const ISSUE_PR_ROWS: readonly ((ctx: PrContext) => StalledAction | null)[] = [
  conflictKick,
  rereview,
  changesStuck,
  readyStalled,
  stalledIssue,
  stalledCi,
  checksTimeout,
];

/** 1 つの PR に当てはまる処置（無ければ null）。mergeable が null で判定できないときは "unknown" */
export function prOutcome(ctx: PrContext): StalledAction | "unknown" | null {
  // claude/issue- 以外の PR は、巡回はレビューの起こし直しだけ
  if (!ctx.hasIssueBranch && ctx.role !== "dispatch") return rereview(ctx);
  if (ctx.pr.mergeable === null) return "unknown";
  const conflicted = conflict(ctx);
  if (conflicted) return conflicted;
  // claude/issue- 以外は、衝突とレビューの起こし直しだけ
  if (!ctx.hasIssueBranch) return rereview(ctx);
  for (const row of ISSUE_PR_ROWS) {
    const action = row(ctx);
    if (action) return action;
  }
  return null;
}
