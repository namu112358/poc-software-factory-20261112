// `claim.ts rest-write <種類> [<番号>] [--add a,b] [--remove c] [--title <題名>] [--head <ブランチ>] [--body-file <ファイル>]`:
// このリポジトリに、手順書が書き込むもの（コメント・ラベル・レビューのコメント・draft と Ready・PR の作成・PR の題名と本文）だけを REST で書き込む。
// 何を送ってよいかは core/rest-write.ts が決める。クラウドの環境が GitHub MCP を用意しなくなり、gh api・curl は settings.json の許可に当たらないため。

import { readFileSync } from "node:fs";

import { planWrite, type WriteInput, type WriteRequest } from "../core/rest-write.ts";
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

/** コマンドの引数から、rest-write の入力を作る（--body-file は中身を読む） */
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
    body,
  };
}

/** 失敗の応答から、エラーに書く文を取り出す（JSON のオブジェクトなら message、それ以外は応答そのもの） */
function errorMessage(data: unknown): string {
  const value =
    typeof data === "object" && data !== null ? (data as { message?: unknown }).message : data;
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** 書き込みが成功したか（外すラベルが付いていなかったときの 404 は成功に数える） */
function succeeded(r: WriteRequest, status: number): boolean {
  return (status >= 200 && status < 300) || (r.missingOk === true && status === 404);
}

export async function runRestWrite() {
  const input = readInput();
  const requests = planWrite(input, REPO);

  const done: { method: string; path: string; status: number; result: unknown }[] = [];
  for (const r of requests) {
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
