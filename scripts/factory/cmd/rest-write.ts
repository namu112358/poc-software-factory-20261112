// `claim.ts rest-write <種類> [<番号>] [--add a,b] [--remove c] [--title <題名>] [--head <ブランチ>] [--body-file <ファイル>]`:
// このリポジトリに、手順書が書き込むもの（コメント・ラベル・レビューのコメント・draft と Ready・PR の作成・PR の題名と本文）だけを REST で書き込む。
// 何を送ってよいかは core/rest-write.ts が決める。クラウドの環境が GitHub MCP を用意しなくなり、gh api・curl は settings.json の許可に当たらないため。

import { readFileSync } from "node:fs";

import { planWrite } from "../core/rest-write.ts";
import { REPO, arg, send } from "./github.ts";

/** 応答から、役が次に使う値（番号・URL・ラベルなど）だけを取り出す */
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

export async function runRestWrite() {
  const [, op, maybeTarget] = process.argv.slice(2);
  const target = maybeTarget?.startsWith("--") ? undefined : maybeTarget;
  const bodyFile = arg("body-file");
  const body = bodyFile === undefined ? undefined : readFileSync(bodyFile, "utf8");
  const requests = planWrite(
    {
      op,
      target,
      add: arg("add"),
      remove: arg("remove"),
      title: arg("title"),
      head: arg("head"),
      body,
    },
    REPO,
  );

  const done: { method: string; path: string; status: number; result: unknown }[] = [];
  for (const r of requests) {
    const res = await send(r.method, r.path, r.body);
    const ok =
      (res.status >= 200 && res.status < 300) || (r.missingOk === true && res.status === 404);
    if (!ok) {
      const message = String(
        (typeof res.data === "object" && res.data !== null
          ? (res.data as { message?: string }).message
          : res.data) ?? "",
      );
      const finished = done.map((d) => `${d.method} ${d.path}`).join("、") || "なし";
      throw new Error(
        `${r.method} ${r.path} → ${res.status} ${message}（ここまでに済んだ書き込み: ${finished}）`,
      );
    }
    done.push({ method: r.method, path: r.path, status: res.status, result: summarize(res.data) });
  }
  return { op, done };
}
