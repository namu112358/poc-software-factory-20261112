// 実装の起動の判定（`claim.ts gate`。実装の手順書の「1.」）。GitHub と git は読まず、集めた入力だけで決める。

import { LABEL, START_LABELS, START_MARK_RE } from "./labels.ts";
import type { Comment } from "./queue.ts";
import { isOwnHead } from "./repo.ts";

export type GateInput = {
  role: "implement";
  number: number;
  sessionUrl: string | null;
  repo: string; // このリポジトリ（owner/name）。フォークの PR を対象にしないために使う
  issueOpen: boolean;
  labels: string[]; // 今の名前に直したラベル
  /** 起動のラベルの最後の labeled。イベントが読めなければ null */
  lastStartAt: string | null; // 起動のラベルの最後の labeled の時刻。イベントが読めなければ null
  labeler: string | null; // 起動のラベルを付けた人（その labeled の actor の login）。読めなければ null
  comments: Comment[]; // 書き込み権限のある人のコメント
  closingPrs: {
    number: number;
    headRef: string;
    headRepo: string | null;
    draft: boolean;
    reviewed: boolean;
  }[]; // Closes #N で参照する開いている PR
  branchExists: boolean; // claude/issue-<N> がある
};

export type GateResult = {
  role: string;
  number: number;
  decision: "stop" | "needs-human" | "takeover" | "lock" | "go";
  reason: string;
  pr: number | null;
  branch: string | null;
  labeler?: string | null; // implement のとき: 起動のラベルを付けた人。役が書き込み権限を確かめる
  ops: { removeLabels: string[]; addLabels: string[]; comment: string | null } | null;
};

type ImplementInput = GateInput;

/** 起動しない（stop）の結果 */
function stopResult(input: GateInput, reason: string): GateResult {
  return {
    role: input.role,
    number: input.number,
    decision: "stop",
    reason,
    pr: null,
    branch: null,
    ops: null,
  };
}

/** 実装を起動しない理由のうち、Issue の状態・ラベル・着手のコメントで決まるもの。無ければ null */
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

/** 実装の起動の判定: 止まる・残った PR やブランチを引き継ぐ（takeover）・着手の鍵を作る（lock） */
function implementGate(input: ImplementInput): GateResult {
  const withLabeler = (r: GateResult): GateResult => ({ ...r, labeler: input.labeler });
  const stop = (reason: string) => withLabeler(stopResult(input, reason));
  const branch = `claude/issue-${input.number}`;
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
  const stopReason = implementStopReason(input);
  if (stopReason !== null) return stop(stopReason);
  // フォークの PR は数えない（外の人が「Closes #N」の PR を出して、実装の着手を止められないように）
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

/**
 * 実装が、起動してよいか（手順書の「1.」）の判定。GitHub と git は読まず、集めた入力だけで決める。
 * 表の行の順に、最初に当たった 1 つだけ。書き込み（ops）は返すだけで、役が行う。
 */
export function gateDecision(input: GateInput): GateResult {
  return implementGate(input);
}
