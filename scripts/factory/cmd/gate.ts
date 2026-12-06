// `claim.ts gate --role implement --number <N>`: 実装が起動してよいか（decision と、役が行う ops）。

import { gateDecision, type GateInput } from "../core/gate.ts";
import { START_LABELS, normalizeLabel } from "../core/labels.ts";
import type { Comment } from "../core/queue.ts";
import { TRUSTED_ASSOCIATIONS } from "../core/repo.ts";
import {
  REPO,
  get,
  getAll,
  sessionUrl,
  sleep,
  type RawIssue,
  type RawTrustedComment,
} from "./github.ts";
import { loadVerdicts } from "./verdicts.ts";

const GATE_WAIT_MS = Number(process.env.FACTORY_GATE_WAIT_MS ?? "60000");

type LabelEvent = {
  event: string;
  created_at: string;
  label?: { name: string };
  actor?: { login: string };
};

/** 起動のラベルの最後の labeled のイベント（無ければ undefined） */
async function loadLastStart(n: number): Promise<LabelEvent | undefined> {
  const events = await getAll<LabelEvent>(`/repos/${REPO}/issues/${n}/events`);
  return events
    .filter(
      (e) => e.event === "labeled" && START_LABELS.includes(normalizeLabel(e.label?.name ?? "")),
    )
    .at(-1);
}

/** 書き込み権限のある人のコメント */
async function loadTrustedComments(n: number): Promise<Comment[]> {
  return (
    await getAll<RawTrustedComment & { created_at: string }>(`/repos/${REPO}/issues/${n}/comments`)
  )
    .filter((c) => TRUSTED_ASSOCIATIONS.includes(c.author_association))
    .map((c): Comment => ({ body: c.body ?? "", createdAt: c.created_at, author: c.user?.login }));
}

/** PR にレビューの記録（Pullfrog の判定か、書き込み権限のある人の factory:review のコメント）があるか */
async function isReviewed(pr: number): Promise<boolean> {
  const issueComments = await getAll<RawTrustedComment>(`/repos/${REPO}/issues/${pr}/comments`);
  return (
    (await loadVerdicts(pr)).length > 0 ||
    issueComments.some(
      (c) =>
        TRUSTED_ASSOCIATIONS.includes(c.author_association) &&
        /<!--\s*factory:review\b/.test(c.body ?? ""),
    )
  );
}

/** Issue を Closes #N で参照する開いている PR */
async function loadClosingPrs(n: number) {
  const closes = new RegExp(`\\bcloses\\s+#${n}\\b`, "i");
  const prs = (
    await getAll<{
      number: number;
      body: string | null;
      draft: boolean;
      head: { ref: string; repo: { full_name: string } | null };
    }>(`/repos/${REPO}/pulls?state=open`)
  ).filter((p) => closes.test(p.body ?? ""));
  return Promise.all(
    prs.map(async (p) => ({
      number: p.number,
      headRef: p.head.ref,
      headRepo: p.head.repo?.full_name ?? null,
      draft: p.draft,
      reviewed: await isReviewed(p.number),
    })),
  );
}

async function loadImplementGate(n: number): Promise<GateInput> {
  const { status, data: issue } = await get<RawIssue>(`/repos/${REPO}/issues/${n}`);
  const labels = status === 404 ? [] : (issue.labels ?? []).map((l) => normalizeLabel(l.name));
  const last = await loadLastStart(n);
  const comments = await loadTrustedComments(n);
  const closingPrs = await loadClosingPrs(n);
  const branchExists =
    (await get<unknown>(`/repos/${REPO}/branches/${encodeURIComponent(`claude/issue-${n}`)}`))
      .status === 200; // 読めない（404 以外の失敗）ときは無いものとして lock に進む。鍵は git push の成否で決まる
  return {
    role: "implement",
    number: n,
    sessionUrl: sessionUrl(),
    repo: REPO,
    issueOpen: status !== 404 && issue.state === "open",
    labels,
    lastStartAt: last?.created_at ?? null,
    labeler: last?.actor?.login ?? null,
    comments,
    closingPrs,
    branchExists,
  };
}

export async function runGate(role: string | undefined, n: number) {
  if (role !== "implement") throw new Error("--role implement を指定する");
  if (!Number.isInteger(n)) throw new Error("--number に Issue の番号を指定する");
  const first = gateDecision(await loadImplementGate(n));
  // 鍵（ブランチ）だけがあり PR が無いときは、別のセッションが鍵を作ってから着手のコメントを書くまでのすき間を待って、読み直す
  if (first.decision === "takeover" && first.pr === null) {
    await sleep(GATE_WAIT_MS);
    return gateDecision(await loadImplementGate(n));
  }
  return first;
}
