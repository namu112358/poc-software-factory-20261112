// 各役の起動の判定（`claim.ts gate`。実装の手順書の「1.」と、購読した PR の指摘を直す前の確かめ）。GitHub と git は読まず、集めた入力だけで決める。

import { sameCommit } from "./commits.ts";
import { LABEL, START_LABELS, START_MARK_RE } from "./labels.ts";
import { stalledComment } from "./marks.ts";
import type { Comment } from "./queue.ts";
import { issueBranch, issueOfBranch, isOwnHead, sameLogin } from "./repo.ts";
import type { Verdict } from "./verdicts.ts";

/** Pullfrog の changes の判定が、この数に達したら人に回す（直して 2 往復しても指摘が残っている） */
export const FIX_ROUND_LIMIT = 3;

/** headRepo: PR の head のリポジトリ（head.repo.full_name。フォークの PR は別の名前。消えていれば null） */
type GatePr = {
  open: boolean;
  draft: boolean;
  headRef: string;
  headSha: string;
  labels: string[];
  headRepo: string | null;
};

/**
 * 判定の入力。
 * - implement: login はこのセッションの GitHub のログイン名（読めなければ null）。assignees は Issue の担当者。
 *   labeler・lastStartAt は起動のラベルの最後の labeled（イベントが読めなければ null）。comments は書き込み権限のある人のコメント。
 *   closingPrs は Closes #N で参照する開いている PR（reviewed: Pullfrog の判定がある）。branchExists は `<login>/issue-<N>` があるか。
 * - fix: reviews は Pullfrog の判定（古い順）。mergeable は、null を読み直した後に false（衝突）にしてから渡す。
 *   issueLabels は PR の Issue（ブランチの番号の Issue）のラベル（読めなければ []）。
 */
export type GateInput =
  | {
      role: "implement";
      number: number;
      sessionUrl: string | null;
      repo: string;
      login: string | null;
      issueOpen: boolean;
      labels: string[];
      lastStartAt: string | null;
      labeler: string | null;
      assignees: string[];
      comments: Comment[];
      closingPrs: {
        number: number;
        headRef: string;
        headRepo: string | null;
        draft: boolean;
        reviewed: boolean;
      }[];
      branchExists: boolean;
    }
  | {
      role: "fix";
      number: number;
      sessionUrl: string | null;
      repo: string;
      pr: GatePr;
      issueLabels: string[];
      reviews: Verdict[];
      mergeable: boolean;
    };

/** 判定の結果。implement の labeler は、役が書き込み権限を確かめるために返す */
export type GateResult = {
  role: string;
  number: number;
  decision: "stop" | "needs-human" | "takeover" | "lock" | "go";
  reason: string;
  pr: number | null;
  branch: string | null;
  labeler?: string | null;
  ops: { removeLabels: string[]; addLabels: string[]; comment: string | null } | null;
  fix?: { changes: boolean; conflict: boolean; removeMergeRequested: boolean } | null;
};

/** mergeable が null（計算中）なら wait してから読み直す。tries 回読んでも null なら衝突（false）として扱う */
export async function settleMergeable(
  read: () => Promise<boolean | null>,
  wait: () => Promise<void>,
  tries = 3,
): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    const v = await read();
    if (v !== null) return v;
    if (i < tries - 1) await wait();
  }
  return false;
}

type ImplementInput = Extract<GateInput, { role: "implement" }>;
type FixInput = Extract<GateInput, { role: "fix" }>;

function stopResult(input: GateInput, reason: string): GateResult {
  return {
    role: input.role,
    number: input.number,
    decision: "stop",
    reason,
    pr: null,
    branch: null,
    ops: null,
    ...(input.role === "fix" ? { fix: null } : {}),
  };
}

function implementStopReason(input: ImplementInput): string | null {
  if (!input.issueOpen) return "Issue が閉じている。";
  if (!input.labels.some((l) => START_LABELS.includes(l))) return "起動のラベルが付いていない。";
  const blocker = [LABEL.epic, LABEL.blockedQuestion, LABEL.needsHuman].find((l) =>
    input.labels.includes(l),
  );
  if (blocker) return `${blocker} が付いている。`;
  const started = input.comments.some(
    (c) => START_MARK_RE.test(c.body) && c.createdAt > (input.lastStartAt ?? ""),
  );
  return started ? "起動のラベルが付いた後に、着手のコメントがもうある。" : null;
}

/**
 * 実装するのは誰の Routine か（同じラベルで、メンバー全員の実装の Routine が起動する）。
 * Issue に担当者がいれば担当者、いなければ起動のラベルを付けた人。自分でなければ、止まる理由を返す。
 * 担当者がいなくて、ラベルを付けた人も読めないときは null（役が labeler を見て人に回す）。
 */
export function notMine(input: {
  login: string;
  assignees: string[];
  labeler: string | null;
}): string | null {
  if (input.assignees.length > 0)
    return input.assignees.some((a) => sameLogin(a, input.login))
      ? null
      : `担当者（${input.assignees.join("・")}）の Routine が実装する。`;
  if (input.labeler !== null && !sameLogin(input.labeler, input.login))
    return `起動のラベルを付けた人（${input.labeler}）の Routine が実装する。`;
  return null;
}

function noLogin(input: ImplementInput): GateResult {
  return {
    role: input.role,
    number: input.number,
    decision: "needs-human",
    reason: "自分の GitHub のログイン名を読めない（ブランチの名前を決められない）。",
    pr: null,
    branch: null,
    labeler: input.labeler,
    ops: {
      removeLabels: START_LABELS.filter((l) => input.labels.includes(l)),
      addLabels: [LABEL.needsHuman],
      comment: stalledComment(
        input.role,
        "no-login",
        "自分の GitHub のログイン名を読めず、ブランチの名前を決められないので、人に回す。",
        input.sessionUrl,
      ),
    },
  };
}

function implementGate(input: ImplementInput): GateResult {
  const withLabeler = (r: GateResult): GateResult => ({ ...r, labeler: input.labeler });
  const stop = (reason: string) => withLabeler(stopResult(input, reason));
  const stopReason = implementStopReason(input);
  if (stopReason !== null) return stop(stopReason);
  if (input.login === null) return noLogin(input);
  const other = notMine({ ...input, login: input.login });
  if (other !== null) return stop(other);
  const branch = issueBranch(input.login, input.number);
  const proceed = (decision: "takeover" | "lock", reason: string, pr: number | null) =>
    withLabeler({
      role: input.role,
      number: input.number,
      decision,
      reason,
      pr,
      branch,
      ops: null,
    });
  const closing = input.closingPrs.filter((p) => isOwnHead(p.headRepo, input.repo));
  if (closing.length > 0) {
    const own = closing.find((p) => p.headRef === branch && p.draft && !p.reviewed);
    if (own)
      return proceed(
        "takeover",
        `残った draft の PR #${own.number} がある（レビュー前）。引き継ぐ。`,
        own.number,
      );
    return stop(`この Issue を Closes で参照する開いている PR（#${closing[0].number}）がある。`);
  }
  if (input.branchExists)
    return proceed(
      "takeover",
      `ブランチ ${branch} が残っている（PR は無い）。取り出して続ける。`,
      null,
    );
  return proceed("lock", `着手の鍵（ブランチ ${branch}）を作ってよい。`, null);
}

function fixStopReason(input: FixInput): string | null {
  const pr = input.pr;
  if (!pr.open) return "PR が閉じている。";
  if (!isOwnHead(pr.headRepo, input.repo))
    return "PR の head がこのリポジトリのブランチでない（フォークの PR）。";
  if (!Number.isInteger(issueOfBranch(pr.headRef)))
    return "head のブランチが、実装の役のブランチ（<ログイン名>/issue-<番号>）でない。";
  if (pr.labels.includes(LABEL.needsHuman)) return "status:needs-human が付いている。";
  const waiting = [LABEL.blockedQuestion, LABEL.needsHuman].find((l) =>
    input.issueLabels.includes(l),
  );
  if (waiting) return `Issue に ${waiting} が付いている（人の答えを待っている）。`;
  return null;
}

function fixRoundLimit(input: FixInput, rounds: number): GateResult {
  return {
    role: input.role,
    number: input.number,
    decision: "needs-human",
    reason: `Pullfrog の changes の判定が ${rounds} 件ある。`,
    pr: input.number,
    branch: null,
    ops: {
      removeLabels: [],
      addLabels: [LABEL.needsHuman],
      comment: stalledComment(
        input.role,
        "round-limit",
        "2 往復直しても Pullfrog の指摘が残っているので、人に回す。",
        input.sessionUrl,
      ),
    },
    fix: null,
  };
}

/** 購読した PR の指摘を直すか: 止まる・往復の上限で人に回す・直す（Pullfrog の指摘の対応か、衝突の解消） */
function fixGate(input: FixInput): GateResult {
  const pr = input.pr;
  const stopReason = fixStopReason(input);
  if (stopReason !== null) return stopResult(input, stopReason);
  const latest = input.reviews.at(-1);
  const changes = !!latest && latest.verdict === "changes" && sameCommit(latest.commit, pr.headSha);
  const conflict = !input.mergeable;
  if (!changes && !conflict)
    return stopResult(
      input,
      "直すものが無い（最新のコミットへの Pullfrog の判定が changes でなく、衝突も無い）。",
    );
  const rounds = input.reviews.filter((r) => r.verdict === "changes").length;
  if (rounds >= FIX_ROUND_LIMIT) return fixRoundLimit(input, rounds);
  return {
    role: input.role,
    number: input.number,
    decision: "go",
    reason:
      [changes ? "Pullfrog の指摘が未対応" : null, conflict ? "main と衝突している" : null]
        .filter(Boolean)
        .join("。") + "。",
    pr: input.number,
    branch: null,
    ops: null,
    fix: { changes, conflict, removeMergeRequested: pr.labels.includes(LABEL.merge) },
  };
}

/**
 * 実装と、購読した PR の指摘の対応が、動いてよいかの判定。GitHub と git は読まず、集めた入力だけで決める。
 * 表の行の順に、最初に当たった 1 つだけ。書き込み（ops）は返すだけで、役が行う。
 */
export function gateDecision(input: GateInput): GateResult {
  if (input.role === "implement") return implementGate(input);
  return fixGate(input);
}
