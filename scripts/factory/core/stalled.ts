// 止まった実装・PR の片付けの判定（`claim.ts stalled`。割り当ての「3.」・巡回の「1.」）。GitHub には書かない。

import type { CheckState } from "./checks.ts";
import type { StalledCommit } from "./commits.ts";
import { LABEL } from "./labels.ts";
import { stalledComment } from "./marks.ts";
import { HUMAN_WAITING, minutesSince, prOutcome, startOf, stopIssue } from "./stalled-pr.ts";

export type StalledPr = {
  number: number;
  headRef: string;
  headSha: string;
  draft: boolean;
  mergeable: boolean | null;
  labels: string[]; // 今の名前に直したラベル
  updatedAt: string; // PR の updated_at
  readyAt: string | null; // 最後に Ready になった時刻（timeline の ready_for_review。無ければ PR を作った時刻）
  appCheck: CheckState; // 最新のコミットの CI（CI_CHECKS: app-check・design-system-check）の最新の実行を combineChecks でまとめたもの
  reviews: { verdict: string; commit: string }[]; // Pullfrog の判定（pullfrog-approval。古い順）
  /** レビューのコミット → それより後のコミット（first-parent）。PR の履歴に無ければ null。head と同じなら [] */
  after: Record<string, StalledCommit[] | null>;
  priorMarks: { action: string; commit: string }[]; // 割り当て・巡回の `action=<処置> commit=<sha>` のコメント（書き込み権限のある人のもの）。同じ処置のくり返しを数える
  bodyCheck: CheckState; // 最新のコミットの pr-body-check の最新の実行
  mergifyTimeout: { at: string } | null; // Mergify の状況のコメントの dequeue_reason.code が CHECKS_TIMEOUT のとき、外れた時刻
};
export type StalledIssue = { number: number; labels: string[]; updatedAt: string };

export type StalledAction = {
  target: "pr" | "issue";
  number: number;
  action: string;
  removeLabels: string[];
  addLabels: string[];
  draft: null | "to-draft" | "to-ready" | "draft-then-ready" | "ready-then-draft";
  issue: null | { number: number; removeLabels: string[]; addLabels: string[] };
  comment: string | null;
};

const ISSUE_BRANCH_RE = /^claude\/issue-(\d+)$/;

/**
 * stalled の入力として、PR ごとに何を読むか（cmd/stalled.ts の loadStalled が使う）。
 * レビューと Ready の時刻は、claude/issue- 以外の PR でも読む（レビューの起こし直しは claude/ のすべての PR が対象。#559）。
 * Ready の時刻は Ready の PR だけ。CI・PR 本文の検査・Mergify の状況は、claude/issue- の PR で mergeable が分かっているときだけ（ほかの行で使う）。
 */
export function stalledLoadPlan(p: { own: boolean; mergeable: boolean | null; draft: boolean }): {
  reviews: boolean;
  readyAt: boolean;
  checks: boolean;
} {
  return { reviews: true, readyAt: !p.draft, checks: p.own && p.mergeable !== null };
}

type StalledInput = {
  role: string;
  now: string;
  sessionUrl: string | null;
  prs: StalledPr[];
  issues: StalledIssue[];
  closedStarted: { number: number; labels: string[] }[];
};

/** PR に status:needs-human、その Issue に人を待っている印があるか（あれば対象外） */
function waitsForHuman(pr: StalledPr, issue: StalledIssue | undefined): boolean {
  if (pr.labels.includes(LABEL.needsHuman)) return true;
  return issue !== undefined && issue.labels.some((l) => HUMAN_WAITING.includes(l));
}

/** PR ごとの判定（行 1〜9）。handledIssues には、PR を持つ Issue の番号を入れる */
function prActions(
  input: StalledInput,
  handledIssues: Set<number>,
): { actions: StalledAction[]; unknown: { pr: number; reason: string }[] } {
  const { role, now, sessionUrl } = input;
  const actions: StalledAction[] = [];
  const unknown: { pr: number; reason: string }[] = [];
  const issueByNumber = new Map(input.issues.map((i) => [i.number, i]));
  for (const pr of input.prs) {
    const m = ISSUE_BRANCH_RE.exec(pr.headRef);
    const issue = m ? issueByNumber.get(Number(m[1])) : undefined;
    if (m) handledIssues.add(Number(m[1]));
    if (waitsForHuman(pr, issue)) continue;
    const idle = Math.min(
      minutesSince(pr.updatedAt, now),
      issue ? minutesSince(issue.updatedAt, now) : Infinity,
    );
    const started = issue ? startOf(issue.labels) : [];
    const hasIssueBranch = m !== null;
    const outcome = prOutcome({ role, now, sessionUrl, pr, issue, hasIssueBranch, idle, started });
    if (outcome === "unknown") unknown.push({ pr: pr.number, reason: "mergeable が null" });
    else if (outcome) actions.push(outcome);
  }
  return { actions, unknown };
}

/** 7（PR が無い Issue）: 作業中の印が付いたまま 60 分動きが無い。PR がある Issue は PR の判定で扱う */
function issueActions(input: StalledInput, handledIssues: Set<number>): StalledAction[] {
  const actions: StalledAction[] = [];
  for (const issue of input.issues) {
    if (handledIssues.has(issue.number)) continue;
    const started = startOf(issue.labels);
    if (started.length === 0 || issue.labels.some((l) => HUMAN_WAITING.includes(l))) continue;
    if (minutesSince(issue.updatedAt, input.now) >= 60) {
      const text = "60 分動きが無いので、人に回す。";
      actions.push(
        stopIssue(issue, started, stalledComment(input.role, "stalled", text, input.sessionUrl)),
      );
    }
  }
  return actions;
}

/** 10: 閉じた Issue に残った作業中の印を外す */
function cleanupActions(closedStarted: StalledInput["closedStarted"]): StalledAction[] {
  const actions: StalledAction[] = [];
  for (const c of closedStarted) {
    const started = startOf(c.labels);
    if (started.length)
      actions.push({
        target: "issue",
        number: c.number,
        action: "cleanup",
        removeLabels: started,
        addLabels: [],
        draft: null,
        issue: null,
        comment: null,
      });
  }
  return actions;
}

/**
 * 止まった実装・PR の判定（dispatch.md・patrol.md の表を 1 つにしたもの）。GitHub には書かず、役が行う操作だけを返す。
 * 1 つの PR・Issue に当てはまる処置は、行の順（1〜9）で最初の 1 つだけ。mergeable が null の PR は unknown に入れ、ほかの行も判定しない。
 * 対象: claude/ の PR（claude/issue- 以外は「衝突」と「レビューが動かなかった」の行だけ。巡回は「レビューが動かなかった」だけ）。PR に status:needs-human、その Issue に blocked-question・needs-human・kind:epic があるものは対象外。
 * issues: 開いていて status:in-progress（-hard）が付いた Issue と、PR の Issue（PR の Issue は prs の headRef から引く）。
 * closedStarted: 閉じた Issue のうち、status:in-progress（-hard）が残っているもの（行 10）。
 */
export function stalledActions(input: StalledInput): {
  role: string;
  now: string;
  actions: StalledAction[];
  unknown: { pr: number; reason: string }[];
} {
  const handledIssues = new Set<number>();
  const prs = prActions(input, handledIssues);
  const actions = [
    ...prs.actions,
    ...issueActions(input, handledIssues),
    ...cleanupActions(input.closedStarted),
  ];
  return { role: input.role, now: input.now, actions, unknown: prs.unknown };
}
