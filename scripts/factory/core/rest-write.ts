// `claim.ts rest-write` の確かめと、送る REST の組み立て（GitHub は読まない・書かない純粋な関数）。
// 役が GitHub に書き込むのはこのサブコマンドだけで行う（GitHub MCP は、つながらないと役が止まった。2026-11-30 のレビュー）。
// できるのは、手順書が書き込むものだけ。マージ・Approve・削除・設定の変更・merge:requested を付けることはできない（人がする）。

import { LABEL } from "./labels.ts";

export const WRITE_OPS = ["comment", "labels", "review", "draft", "ready", "create-branch", "create-pr", "update-pr"] as const;

/** rest-write の引数（--body-file は読んだ中身を body に入れて渡す） */
export type WriteInput = {
  op: string | undefined;
  /** Issue・PR の番号。create-branch ではブランチ名（create-pr では使わない） */
  target?: string;
  /** labels: 付けるラベル・外すラベル（カンマ区切り） */
  add?: string;
  remove?: string;
  title?: string;
  /** create-pr: PR のブランチ */
  head?: string;
  /** --body-file の中身 */
  body?: string;
  /** create-branch: main の最新のコミット（cmd が読んで渡す） */
  mainSha?: string;
};

export type WriteRequest = {
  method: "POST" | "PATCH" | "DELETE";
  path: string;
  body?: Record<string, unknown>;
  /** 404 を「もう無い」として成功に数える（外すラベルが付いていなかったとき） */
  missingOk?: boolean;
  /** 422 の「already exists」を「もうある」として成功に数える（create-branch の鍵を、別のセッションが先に作ったとき） */
  existsOk?: boolean;
};

const USAGE = [
  "node scripts/factory/claim.ts rest-write comment <番号> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write labels <番号> [--remove a,b] [--add c,d]",
  "node scripts/factory/claim.ts rest-write review <PR> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write draft <PR>（ready <PR>）",
  "node scripts/factory/claim.ts rest-write create-branch claude/<名前>",
  "node scripts/factory/claim.ts rest-write create-pr --head claude/<名前> --title <題名> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write update-pr <PR> [--title <題名>] [--body-file <ファイル>]",
].join(" / ");

function fail(why: string): never {
  throw new Error(`${why}（使い方: ${USAGE}）`);
}

function number(value: string | undefined): number {
  if (value === undefined || !/^[1-9]\d{0,9}$/.test(value)) fail("Issue・PR の番号を正の整数で指定する");
  return Number(value);
}

function labelNames(value: string | undefined): string[] {
  const names = (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (const n of names) if (!/^[A-Za-z0-9][A-Za-z0-9:._-]*$/.test(n)) fail(`ラベルの名前が不正: ${n}`);
  return names;
}

/** このリポジトリで役が作ってよいブランチ（`claude/` で始まる、git の名前として正しいもの） */
function claudeBranch(value: string | undefined): string {
  const v = value ?? "";
  const ok = /^claude\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(v) && !v.includes("..") && !/(\.lock|\.)$/.test(v) && !/\/\./.test(v);
  if (!ok) fail(`claude/ で始まるブランチ名を指定する: ${v}`);
  return v;
}

function text(value: string | undefined, what: string): string {
  if (value === undefined || value.trim() === "") fail(`${what}を --body-file のファイルに書いて渡す（空は不可）`);
  return value;
}

function title(value: string | undefined): string {
  const t = (value ?? "").trim();
  if (t === "" || /[\r\n]/.test(t) || t.length > 256) fail("題名を 1 行（256 文字まで）で --title に指定する");
  return t;
}

/**
 * rest-write の引数を確かめ、送る REST を順に返す。手順書が書き込むもの以外は例外にする。
 * - labels は、外す（DELETE）を先に、付ける（POST）を後に送る（「外してから付ける」。README の止まり方）。merge:requested は付けられない（人だけ）。
 * - review は COMMENT だけ（Approve はしない）。create-pr は必ず draft で、base は main。
 * - draft / ready は、クラウドのプロキシが用意する道（`pulls/<番号>/ccr/...`。REST には draft の切り替えが無い）で送る。
 */
export function planWrite(input: WriteInput, repo: string): WriteRequest[] {
  const base = `/repos/${repo}`;
  switch (input.op) {
    case "comment":
      return [{ method: "POST", path: `${base}/issues/${number(input.target)}/comments`, body: { body: text(input.body, "コメント") } }];
    case "labels": {
      const n = number(input.target);
      const add = labelNames(input.add);
      const remove = labelNames(input.remove);
      if (add.length === 0 && remove.length === 0) fail("--add か --remove に、ラベルを 1 つ以上指定する");
      if (add.includes(LABEL.merge)) fail(`${LABEL.merge} は人だけが付ける`);
      return [
        ...remove.map((name): WriteRequest => ({ method: "DELETE", path: `${base}/issues/${n}/labels/${encodeURIComponent(name)}`, missingOk: true })),
        ...(add.length > 0 ? [{ method: "POST", path: `${base}/issues/${n}/labels`, body: { labels: add } } as WriteRequest] : []),
      ];
    }
    case "review":
      return [{ method: "POST", path: `${base}/pulls/${number(input.target)}/reviews`, body: { body: text(input.body, "レビューのコメント"), event: "COMMENT" } }];
    case "draft":
      return [{ method: "POST", path: `${base}/pulls/${number(input.target)}/ccr/convert_to_draft` }];
    case "ready":
      return [{ method: "POST", path: `${base}/pulls/${number(input.target)}/ccr/ready_for_review` }];
    case "create-branch": {
      const branch = claudeBranch(input.target);
      if (!input.mainSha || !/^[0-9a-f]{40}$/.test(input.mainSha)) fail("main の最新のコミットが読めない");
      return [{ method: "POST", path: `${base}/git/refs`, body: { ref: `refs/heads/${branch}`, sha: input.mainSha }, existsOk: true }];
    }
    case "create-pr":
      return [{
        method: "POST",
        path: `${base}/pulls`,
        body: { title: title(input.title), head: claudeBranch(input.head), base: "main", body: text(input.body, "PR の本文"), draft: true },
      }];
    case "update-pr": {
      const n = number(input.target);
      const body: Record<string, unknown> = {};
      if (input.title !== undefined) body.title = title(input.title);
      if (input.body !== undefined) body.body = text(input.body, "PR の本文");
      if (Object.keys(body).length === 0) fail("--title か --body-file を指定する");
      return [{ method: "PATCH", path: `${base}/pulls/${n}`, body }];
    }
    default:
      return fail(`書き込みの種類を ${WRITE_OPS.join(" / ")} から指定する`);
  }
}
