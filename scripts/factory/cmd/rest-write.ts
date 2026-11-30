// `claim.ts rest-write <種類> [<番号|ブランチ>] [--add a,b] [--remove c] [--title <題名>] [--head <ブランチ>] [--body-file <ファイル>]`:
// このリポジトリに、手順書が書き込むもの（コメント・ラベル・レビューのコメント・draft と Ready・ブランチと PR の作成・PR の題名と本文）だけを REST で書き込む。
// 何を送ってよいかは core/rest-write.ts が決める。GitHub MCP がつながらないと役が止まり、gh api・curl は settings.json の許可に当たらないため。

import { readFileSync } from "node:fs";
import { planWrite } from "../core/rest-write.ts";
import { REPO, arg, get, send } from "./github.ts";

type Summary = { number?: number; id?: number; html_url?: string; draft?: boolean; labels?: string[]; ref?: string };

/** 応答から、役が次に使う値（番号・URL・ラベルなど）だけを取り出す */
function summarize(data: unknown): Summary | unknown {
  if (Array.isArray(data)) return { labels: data.map((l) => (l as { name?: string }).name).filter(Boolean) };
  if (data === null || typeof data !== "object") return data;
  const d = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of ["number", "id", "html_url", "draft", "ref", "message"]) if (d[k] !== undefined) out[k] = d[k];
  return Object.keys(out).length > 0 ? out : data;
}

export async function runRestWrite() {
  const [, op, maybeTarget] = process.argv.slice(2);
  const target = maybeTarget?.startsWith("--") ? undefined : maybeTarget;
  const bodyFile = arg("body-file");
  const body = bodyFile === undefined ? undefined : readFileSync(bodyFile, "utf8");
  let mainSha: string | undefined;
  if (op === "create-branch") {
    const main = await get<{ object?: { sha?: string } }>(`/repos/${REPO}/git/ref/heads/main`);
    mainSha = main.data.object?.sha;
  }
  const requests = planWrite({ op, target, add: arg("add"), remove: arg("remove"), title: arg("title"), head: arg("head"), body, mainSha }, REPO);

  const done: { method: string; path: string; status: number; result: unknown }[] = [];
  for (const r of requests) {
    const res = await send(r.method, r.path, r.body);
    const message = String((typeof res.data === "object" && res.data !== null ? (res.data as { message?: string }).message : res.data) ?? "");
    const ok =
      (res.status >= 200 && res.status < 300) ||
      (r.missingOk === true && res.status === 404) ||
      (r.existsOk === true && res.status === 422 && /already exists/i.test(message));
    if (!ok) {
      const finished = done.map((d) => `${d.method} ${d.path}`).join("、") || "なし";
      throw new Error(`${r.method} ${r.path} → ${res.status} ${message}（ここまでに済んだ書き込み: ${finished}）`);
    }
    done.push({ method: r.method, path: r.path, status: res.status, result: summarize(res.data) });
  }
  // create-branch は、鍵（ブランチ）を自分が作れたか（created）を返す。false なら別のセッションが先に作った
  if (op === "create-branch") return { op, created: done[0].status === 201, branch: target, sha: mainSha, done };
  return { op, done };
}
