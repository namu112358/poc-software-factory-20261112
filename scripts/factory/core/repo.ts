// 役が扱う PR・コメントの信頼の判定（フォークの PR・書き込み権限のない人を数えない）と、実装のブランチの名前。

/**
 * 印を信じるのは、書き込み権限のある人（author_association が OWNER・MEMBER・COLLABORATOR）のレビュー・コメントだけ
 * （PR のレビューは誰でも書けるので、ほかの人が印を偽って ok にできないように）。
 */
export const TRUSTED_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];

export type HeadRef = { ref: string; repo?: { full_name: string } | null };

/**
 * 実装の役のブランチ `<ログイン名>/issue-<番号>`。ログイン名は、実装した人（Routine の持ち主）の GitHub のログイン名
 * （PR の作成者は bot なので、誰の Routine が出した PR かをブランチ名で見分ける）。
 * 前の形 `claude/issue-<番号>` も、ログイン名が claude のものとして同じに読む。
 */
export const ISSUE_BRANCH_RE = /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/issue-([1-9]\d{0,9})$/;

/** 実装の役のブランチ名から Issue の番号を取り出す。実装の役のブランチでなければ NaN */
export function issueOfBranch(ref: string): number {
  return Number(ISSUE_BRANCH_RE.exec(ref)?.[2] ?? NaN);
}

/** 実装の役のブランチ名 */
export function issueBranch(login: string, n: number): string {
  return `${login}/issue-${n}`;
}

/** ブランチが、その Issue の実装の役のブランチか（誰のものでも） */
export function isIssueBranch(ref: string, n: number): boolean {
  return issueOfBranch(ref) === n;
}

/**
 * 役が扱う PR か: このリポジトリのブランチで、実装の役のブランチ（`<ログイン名>/issue-<番号>`）か、`claude/` で始まる（有人のセッション・振り返りの役）。
 * フォークの PR は、ブランチ名を同じ形にしても対象にしない（片付けのラベル・draft の付け外し・コメントを、外の人が起こせないように）
 */
export function isOwnClaudePr(p: { head: HeadRef }, repo: string): boolean {
  const ref = p.head.ref;
  const factoryBranch = ref.startsWith("claude/") || Number.isInteger(issueOfBranch(ref));
  return factoryBranch && isOwnHead(p.head.repo?.full_name ?? null, repo);
}

/** PR の head がこのリポジトリのブランチか（フォーク・消えたフォークは false）。フォークの判定はここだけに置く */
export function isOwnHead(headRepo: string | null, repo: string): boolean {
  return headRepo !== null && headRepo === repo;
}

/** GitHub のログイン名の比べ方（大文字と小文字を区別しない） */
export function sameLogin(a: string | null | undefined, b: string | null | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}
