// `claim.ts gate --role implement|fix --number <N>`: 実装と、購読した PR の指摘の対応が、動いてよいか（decision と、役が行う ops）。

import { gateDecision, settleMergeable, type GateInput } from "../core/gate.ts";
import { LABEL, START_LABELS, normalizeLabel } from "../core/labels.ts";
import type { Comment } from "../core/queue.ts";
import { TRUSTED_ASSOCIATIONS, issueBranch, issueOfBranch } from "../core/repo.ts";
import {
  REPO,
  get,
  getAll,
  myLogin,
  sessionUrl,
  sleep,
  type RawIssue,
  type RawPull,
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

async function loadLastStart(n: number): Promise<LabelEvent | undefined> {
  const events = await getAll<LabelEvent>(`/repos/${REPO}/issues/${n}/events`);
  return events
    .filter(
      (e) => e.event === "labeled" && START_LABELS.includes(normalizeLabel(e.label?.name ?? "")),
    )
    .at(-1);
}

async function loadTrustedComments(n: number): Promise<Comment[]> {
  return (
    await getAll<RawTrustedComment & { created_at: string }>(`/repos/${REPO}/issues/${n}/comments`)
  )
    .filter((c) => TRUSTED_ASSOCIATIONS.includes(c.author_association))
    .map((c): Comment => ({ body: c.body ?? "", createdAt: c.created_at, author: c.user?.login }));
}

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
      reviewed: (await loadVerdicts(p.number)).length > 0,
    })),
  );
}

/** ブランチがあるか。読めない（404 以外の失敗）ときは無いものとして lock に進む。鍵は git push の成否で決まる */
export async function branchExists(branch: string): Promise<boolean> {
  return (
    (await get<unknown>(`/repos/${REPO}/branches/${encodeURIComponent(branch)}`)).status === 200
  );
}

async function loadIssueState(
  n: number,
): Promise<{ issueOpen: boolean; labels: string[]; assignees: string[] }> {
  const { status, data } = await get<RawIssue & { assignees?: { login: string }[] | null }>(
    `/repos/${REPO}/issues/${n}`,
  );
  if (status === 404) return { issueOpen: false, labels: [], assignees: [] };
  return {
    issueOpen: data.state === "open",
    labels: (data.labels ?? []).map((l) => normalizeLabel(l.name)),
    assignees: (data.assignees ?? []).map((a) => a.login),
  };
}

async function loadImplementGate(n: number): Promise<GateInput> {
  const login = await myLogin();
  const last = await loadLastStart(n);
  return {
    role: "implement",
    number: n,
    sessionUrl: sessionUrl(),
    repo: REPO,
    login,
    ...(await loadIssueState(n)),
    lastStartAt: last?.created_at ?? null,
    labeler: last?.actor?.login ?? null,
    comments: await loadTrustedComments(n),
    closingPrs: await loadClosingPrs(n),
    branchExists: login !== null && (await branchExists(issueBranch(login, n))),
  };
}

type GatePrInfo = Extract<GateInput, { role: "fix" }>["pr"];

const readPull = async (n: number) => (await get<RawPull>(`/repos/${REPO}/pulls/${n}`)).data;

function gatePr(full: RawPull): GatePrInfo {
  return {
    open: (full as RawPull & { state?: string }).state === "open",
    draft: full.draft,
    headRef: full.head?.ref ?? "",
    headSha: full.head?.sha ?? "",
    headRepo: full.head?.repo?.full_name ?? null,
    labels: (full.labels ?? []).map((l) => normalizeLabel(l.name)),
  };
}

/**
 * 指摘の対応の判定に使う mergeable。マージの直後は計算中（null）のことがあるので、直す対象になりうるときだけ、待って読み直す。
 * 対象になりえない PR は読み直さず、true（衝突なし）として渡す。
 */
export async function loadFixMergeable(n: number, pr: GatePrInfo, full: RawPull): Promise<boolean> {
  const eligible =
    pr.open && Number.isInteger(issueOfBranch(pr.headRef)) && !pr.labels.includes(LABEL.needsHuman);
  if (!eligible) return true;
  let usedFirst = false;
  return settleMergeable(
    async () => {
      if (usedFirst) return (await readPull(n)).mergeable ?? null;
      usedFirst = true;
      return full.mergeable ?? null;
    },
    () => sleep(GATE_WAIT_MS),
  );
}

async function loadIssueLabels(headRef: string): Promise<string[]> {
  const no = issueOfBranch(headRef);
  if (!Number.isInteger(no)) return [];
  return (await loadIssueState(no)).labels;
}

async function loadFixGate(n: number): Promise<GateInput> {
  const full = await readPull(n);
  const pr = gatePr(full);
  return {
    role: "fix",
    number: n,
    sessionUrl: sessionUrl(),
    repo: REPO,
    pr,
    issueLabels: await loadIssueLabels(pr.headRef),
    reviews: await loadVerdicts(n),
    mergeable: await loadFixMergeable(n, pr, full),
  };
}

/**
 * gate のサブコマンド。実装で、鍵（ブランチ）だけがあり PR が無いときは、別のセッションが鍵を作ってから
 * 着手のコメントを書くまでのすき間を待って、読み直す。
 */
export async function runGate(role: string | undefined, n: number) {
  if (role !== "implement" && role !== "fix")
    throw new Error("--role implement か fix を指定する（レビューは Pullfrog が行う）");
  if (!Number.isInteger(n)) throw new Error("--number に Issue か PR の番号を指定する");
  if (role === "fix") return gateDecision(await loadFixGate(n));
  const first = gateDecision(await loadImplementGate(n));
  if (first.decision === "takeover" && first.pr === null) {
    await sleep(GATE_WAIT_MS);
    return gateDecision(await loadImplementGate(n));
  }
  return first;
}
