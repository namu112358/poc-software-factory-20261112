// GitHub の REST を読む道具と、コマンドの引数・セッションの読み取り（どのサブコマンドも使う）。書き込み（send）を使うのは rest-write だけ。

import { issueOfBranch, type HeadRef } from "../core/repo.ts";
import { sessionIdFromUrl } from "../core/session.ts";

export const REPO = process.env.FACTORY_REPO ?? "namu112358/poc-software-factory-20261112";
const API = "https://api.github.com";

export type RawIssue = {
  number: number;
  body: string | null;
  state: string;
  pull_request?: unknown;
  labels?: { name: string }[];
};
export type RawComment = {
  body: string | null;
  created_at: string;
  issue_url: string;
  user?: { login: string };
};
export type RawPull = {
  number: number;
  draft: boolean;
  mergeable?: boolean | null;
  created_at: string;
  updated_at: string;
  head: HeadRef & { sha: string };
  labels?: { name: string }[];
};
export type RawTrustedComment = {
  body: string | null;
  updated_at: string;
  author_association: string;
  user?: { login: string };
};

function headers(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN;
  // GitHub Actions の中では GITHUB_TOKEN を使う（クラウドのセッションでは、プロキシが認証を付ける）
  return {
    Accept: "application/vnd.github+json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function get<T>(path: string): Promise<{ status: number; data: T }> {
  const res = await fetch(`${API}${path}`, { headers: headers() });
  if (res.status === 404) return { status: 404, data: [] as T };
  if (!res.ok) throw new Error(`GET ${path} → ${res.status} ${await res.text()}`);
  return { status: res.status, data: (await res.json()) as T };
}

/** REST に書き込む（rest-write だけが使う）。状態コードと、応答の JSON（JSON でなければ文字列、空なら null）を返す */
export async function send(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<{ status: number; data: unknown }> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...headers(),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await res.text();
  let data: unknown = null;
  if (raw !== "") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  return { status: res.status, data };
}

export async function getAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 10; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const { data } = await get<T[]>(`${path}${sep}per_page=100&page=${page}`);
    out.push(...data);
    if (data.length < 100) break;
  }
  return out;
}

/** PR のブランチ名 `<ログイン名>/issue-<番号>` から Issue の番号を取り出す。それ以外は NaN */
export const issueOf = issueOfBranch;

/** このセッションの GitHub のログイン名（Routine の持ち主）。読めなければ null */
export async function myLogin(): Promise<string | null> {
  try {
    const { status, data } = await get<{ login?: string }>("/user");
    return status === 200 && typeof data.login === "string" ? data.login : null;
  } catch {
    return null;
  }
}

export function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

export function mySession(): string | null {
  return sessionIdFromUrl(process.env.CLAUDE_CODE_REMOTE_SDK_URL);
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const sessionUrl = () => (mySession() ? `https://claude.ai/code/${mySession()}` : null);
