// `claim.ts rest-write` の確かめと、送る REST の組み立て（GitHub は読まない・書かない純粋な関数）。
// 役が GitHub の Issue・PR に書き込むのは、このサブコマンドだけで行う（クラウドの環境が GitHub MCP を用意しなくなり、役が書き込めずに止まった。2026-11-30 のレビュー）。
// できるのは、手順書が書き込むものだけ。マージ・Approve・レビュー・削除・設定の変更・merge:requested を付けることはできない（人がする。レビューは Pullfrog）。
// ブランチは作らない（プロキシが REST でのブランチの作成を断る。実装の着手の鍵は git push で作る）。

import { LABEL } from "./labels.ts";

/** 書き込みの種類 */
export const WRITE_OPS = [
  "comment",
  "labels",
  "draft",
  "ready",
  "create-pr",
  "update-pr",
  "reply",
  "resolve",
] as const;

/** PR を bot（GitHub App）の名義で作るワークフロー。main の定義で動く */
export const CREATE_PR_WORKFLOW = "factory-create-pr.yml";

/** rest-write の引数（--body-file は読んだ中身を body に入れて渡す。comment は reply・resolve の行コメントの ID） */
export type WriteInput = {
  op: string | undefined;
  target?: string;
  add?: string;
  remove?: string;
  title?: string;
  head?: string;
  body?: string;
  comment?: string;
};

/** 送る REST。missingOk は 404 を「もう無い」として成功に数える。awaitPr は、送った後にそのブランチの PR ができるまで待つ（create-pr） */
export type WriteRequest = {
  method: "POST" | "PATCH" | "DELETE";
  path: string;
  body?: Record<string, unknown>;
  missingOk?: boolean;
  awaitPr?: string;
};

const USAGE = [
  "node scripts/factory/claim.ts rest-write comment <番号> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write labels <番号> [--remove a,b] [--add c,d]",
  "node scripts/factory/claim.ts rest-write draft <PR>（ready <PR>）",
  "node scripts/factory/claim.ts rest-write create-pr --head <ログイン名>/<名前> --title <題名> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write update-pr <PR> [--title <題名>] [--body-file <ファイル>]",
  "node scripts/factory/claim.ts rest-write reply <PR> --comment <行コメントの ID> --body-file <ファイル>",
  "node scripts/factory/claim.ts rest-write resolve <PR> --comment <行コメントの ID>",
].join(" / ");

function fail(why: string): never {
  throw new Error(`${why}（使い方: ${USAGE}）`);
}

function number(value: string | undefined, what = "Issue・PR の番号"): number {
  if (value === undefined || !/^[1-9]\d{0,15}$/.test(value)) fail(`${what}を正の整数で指定する`);
  return Number(value);
}

function labelNames(value: string | undefined): string[] {
  const names = (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const n of names)
    if (!/^[A-Za-z0-9][A-Za-z0-9:._-]*$/.test(n)) fail(`ラベルの名前が不正: ${n}`);
  return names;
}

/**
 * 役が PR を出してよいブランチ: `<ログイン名>/<名前>`（実装の役は `<ログイン名>/issue-<番号>`。有人のセッションの `claude/<名前>` もこの形）で、
 * git の名前として正しいもの。main など、`/` の無い名前は断る。
 */
export function prBranch(value: string | undefined): string {
  const v = value ?? "";
  const ok =
    /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(v) &&
    !v.includes("..") &&
    !/(\.lock|\.)$/.test(v) &&
    !/\/\./.test(v);
  if (!ok) fail(`<ログイン名>/<名前> の形のブランチ名を指定する: ${v}`);
  return v;
}

function text(value: string | undefined, what: string): string {
  if (value === undefined || value.trim() === "")
    fail(`${what}を --body-file のファイルに書いて渡す（空は不可）`);
  return value;
}

function title(value: string | undefined): string {
  const t = (value ?? "").trim();
  if (t === "" || /[\r\n]/.test(t) || t.length > 256)
    fail("題名を 1 行（256 文字まで）で --title に指定する");
  return t;
}

type WriteOp = (typeof WRITE_OPS)[number];

function planLabels(input: WriteInput, base: string): WriteRequest[] {
  const n = number(input.target);
  const add = labelNames(input.add);
  const remove = labelNames(input.remove);
  if (add.length === 0 && remove.length === 0)
    fail("--add か --remove に、ラベルを 1 つ以上指定する");
  if (add.includes(LABEL.merge)) fail(`${LABEL.merge} は人だけが付ける`);
  const requests = remove.map((name): WriteRequest => ({
    method: "DELETE",
    path: `${base}/issues/${n}/labels/${encodeURIComponent(name)}`,
    missingOk: true,
  }));
  if (add.length > 0)
    requests.push({ method: "POST", path: `${base}/issues/${n}/labels`, body: { labels: add } });
  return requests;
}

/** workflow_dispatch の入力は、合わせて 65,535 文字まで */
export const CREATE_PR_MAX_CHARS = 60_000;

function planCreatePr(input: WriteInput, base: string): WriteRequest[] {
  const head = prBranch(input.head);
  const t = title(input.title);
  const body = text(input.body, "PR の本文");
  if (head.length + t.length + body.length > CREATE_PR_MAX_CHARS)
    fail(`題名と本文が長すぎる（合わせて ${CREATE_PR_MAX_CHARS} 文字まで）`);
  return [
    {
      method: "POST",
      path: `${base}/actions/workflows/${CREATE_PR_WORKFLOW}/dispatches`,
      body: { ref: "main", inputs: { head, title: t, body } },
      awaitPr: head,
    },
  ];
}

function planUpdatePr(input: WriteInput, base: string): WriteRequest[] {
  const n = number(input.target);
  const body: Record<string, unknown> = {};
  if (input.title !== undefined) body.title = title(input.title);
  if (input.body !== undefined) body.body = text(input.body, "PR の本文");
  if (Object.keys(body).length === 0) fail("--title か --body-file を指定する");
  return [{ method: "PATCH", path: `${base}/pulls/${n}`, body }];
}

const PLANNERS: Record<WriteOp, (input: WriteInput, base: string) => WriteRequest[]> = {
  comment: (input, base) => [
    {
      method: "POST",
      path: `${base}/issues/${number(input.target)}/comments`,
      body: { body: text(input.body, "コメント") },
    },
  ],
  labels: planLabels,
  draft: (input, base) => [
    { method: "POST", path: `${base}/pulls/${number(input.target)}/ccr/convert_to_draft` },
  ],
  ready: (input, base) => [
    { method: "POST", path: `${base}/pulls/${number(input.target)}/ccr/ready_for_review` },
  ],
  "create-pr": planCreatePr,
  "update-pr": planUpdatePr,
  reply: (input, base) => [
    {
      method: "POST",
      path: `${base}/pulls/${number(input.target)}/comments/${number(input.comment, "行コメントの ID")}/replies`,
      body: { body: text(input.body, "返信") },
    },
  ],
  resolve: (input, base) => [
    {
      method: "POST",
      path: `${base}/pulls/${number(input.target)}/ccr/comments/${number(input.comment, "行コメントの ID")}/resolve`,
    },
  ],
};

/**
 * rest-write の引数を確かめ、送る REST を順に返す。手順書が書き込むもの以外は例外にする。
 * - labels は、外す（DELETE）を先に、付ける（POST）を後に送る（「外してから付ける」。README の止まり方）。merge:requested は付けられない（人だけ）。
 * - create-pr は自分では作らず、ワークフロー（CREATE_PR_WORKFLOW）を起動して bot の名義で作らせる（作成者が人にならないように）。PR は必ず draft で、base は main。
 * - draft / ready と、行コメントのスレッドの解決（resolve）は、クラウドのプロキシが用意する道（`pulls/<番号>/ccr/...`）で送る。
 */
export function planWrite(input: WriteInput, repo: string): WriteRequest[] {
  const op = WRITE_OPS.find((o) => o === input.op);
  if (op === undefined) return fail(`書き込みの種類を ${WRITE_OPS.join(" / ")} から指定する`);
  return PLANNERS[op](input, `/repos/${repo}`);
}
