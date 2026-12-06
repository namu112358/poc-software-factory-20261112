// `claim.ts rest-write <種類> [<番号>] [--add a,b] [--remove c] [--title <題名>] [--head <ブランチ>] [--comment <ID>] [--body-file <ファイル>]`:
// このリポジトリに、手順書が書き込むもの（コメント・ラベル・draft と Ready・PR の作成・PR の題名と本文・指摘への返信と解決）だけを REST で書き込む。
// 何を送ってよいかは core/rest-write.ts が決める。クラウドの環境が GitHub MCP を用意しなくなり、gh api・curl は settings.json の許可に当たらないため。

import { readFileSync } from "node:fs";

import {
  CREATE_PR_WORKFLOW,
  planWrite,
  type WriteInput,
  type WriteRequest,
} from "../core/rest-write.ts";
import { REPO, arg, get, send, sleep } from "./github.ts";

const CREATE_PR_TIMEOUT_MS = Number(process.env.FACTORY_CREATE_PR_TIMEOUT_MS ?? "180000");
const CREATE_PR_POLL_MS = Number(process.env.FACTORY_CREATE_PR_POLL_MS ?? "5000");

function summarize(data: unknown): unknown {
  if (Array.isArray(data))
    return { labels: data.map((l) => (l as { name?: string }).name).filter(Boolean) };
  if (data === null || typeof data !== "object") return data;
  const d = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of ["number", "id", "html_url", "draft", "message"])
    if (d[k] !== undefined) out[k] = d[k];
  return Object.keys(out).length > 0 ? out : data;
}

function readInput(): WriteInput {
  const [, op, maybeTarget] = process.argv.slice(2);
  const target = maybeTarget?.startsWith("--") ? undefined : maybeTarget;
  const bodyFile = arg("body-file");
  const body = bodyFile === undefined ? undefined : readFileSync(bodyFile, "utf8");
  return {
    op,
    target,
    add: arg("add"),
    remove: arg("remove"),
    title: arg("title"),
    head: arg("head"),
    comment: arg("comment"),
    body,
  };
}

function errorMessage(data: unknown): string {
  const value =
    typeof data === "object" && data !== null ? (data as { message?: unknown }).message : data;
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
}

function succeeded(r: WriteRequest, status: number): boolean {
  return (status >= 200 && status < 300) || (r.missingOk === true && status === 404);
}

type RawCreatedPr = {
  number: number;
  html_url: string;
  draft: boolean;
  user?: { login: string; type: string };
};
type RawRun = {
  display_title: string;
  html_url: string;
  status: string;
  conclusion: string | null;
};

/** できた PR（bot が作ったか・draft か）の出力 */
export type CreatedPr = {
  number: number;
  url: string;
  author: string | null;
  authorType: string | null;
  draft: boolean;
  status: "created" | "existing";
};

function created(pr: RawCreatedPr, status: CreatedPr["status"]): CreatedPr {
  return {
    number: pr.number,
    url: pr.html_url,
    author: pr.user?.login ?? null,
    authorType: pr.user?.type ?? null,
    draft: pr.draft,
    status,
  };
}

async function openPrOf(head: string): Promise<RawCreatedPr | undefined> {
  const owner = REPO.split("/")[0];
  const { data } = await get<RawCreatedPr[]>(
    `/repos/${REPO}/pulls?head=${encodeURIComponent(`${owner}:${head}`)}&state=open&per_page=1`,
  );
  return data[0];
}

async function failedRun(head: string, since: string): Promise<RawRun | undefined> {
  const { data } = await get<{ workflow_runs?: RawRun[] }>(
    `/repos/${REPO}/actions/workflows/${CREATE_PR_WORKFLOW}/runs?event=workflow_dispatch&created=${encodeURIComponent(`>=${since}`)}&per_page=20`,
  );
  return (data.workflow_runs ?? []).find(
    (r) =>
      r.display_title === `PR を作る ${head}` &&
      r.status === "completed" &&
      r.conclusion !== "success",
  );
}

/**
 * create-pr: 開いた PR がもうあればそれを返し、無ければワークフローを起動して、PR ができるまで待つ（bot の名義で作らせる）。
 * ブランチが GitHub に無い・ワークフローが失敗した・時間内にできなかったときは例外（自分で PR を作り直さない）。
 */
export async function createPrByWorkflow(
  r: WriteRequest & { awaitPr: string },
): Promise<CreatedPr> {
  const head = r.awaitPr;
  const existing = await openPrOf(head);
  if (existing) return created(existing, "existing");
  const branch = await get<unknown>(`/repos/${REPO}/branches/${encodeURIComponent(head)}`);
  if (branch.status !== 200) throw new Error(`ブランチ ${head} が GitHub に無い。先に push する。`);
  const since = new Date(Date.now() - 10_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const res = await send(r.method, r.path, r.body);
  if (!succeeded(r, res.status))
    throw new Error(
      `PR を作るワークフローを起動できない（${res.status} ${errorMessage(res.data)}）。`,
    );
  const deadline = Date.now() + CREATE_PR_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(CREATE_PR_POLL_MS);
    const pr = await openPrOf(head);
    if (pr) return created(pr, "created");
    const failed = await failedRun(head, since);
    if (failed)
      throw new Error(
        `PR を作るワークフローが失敗した（${failed.conclusion}）。記録: ${failed.html_url}`,
      );
  }
  throw new Error(
    `${CREATE_PR_TIMEOUT_MS / 1000} 秒待っても PR ができなかった。ワークフロー ${CREATE_PR_WORKFLOW} の実行を確かめる。`,
  );
}

/** rest-write のサブコマンド */
export async function runRestWrite() {
  const input = readInput();
  const requests = planWrite(input, REPO);

  const done: { method: string; path: string; status: number; result: unknown }[] = [];
  for (const r of requests) {
    if (r.awaitPr !== undefined) {
      const pr = await createPrByWorkflow({ ...r, awaitPr: r.awaitPr });
      return { op: input.op, done, pr };
    }
    const res = await send(r.method, r.path, r.body);
    if (!succeeded(r, res.status)) {
      const finished = done.map((d) => `${d.method} ${d.path}`).join("、") || "なし";
      throw new Error(
        `${r.method} ${r.path} → ${res.status} ${errorMessage(res.data)}（ここまでに済んだ書き込み: ${finished}）`,
      );
    }
    done.push({ method: r.method, path: r.path, status: res.status, result: summarize(res.data) });
  }
  return { op: input.op, done };
}
