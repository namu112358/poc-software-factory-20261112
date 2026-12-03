// ログインした時点でセッションに写した記録（前回のログイン・失敗の回数・ロックの回数）を読む処理と、その表示。
// 書き込むのはログイン（auth.ts の login）。本人のセッションからだけ読む。
import { getDb, type Db } from "./db/index.ts";

/**
 * 有効なセッションの「ログインした時点で、前回のログインのあとにパスワードを誤ったログインの回数」を返す。
 * ログインした時点で決まり、そのあとの失敗では変わらない。期限切れ・不明なトークンは undefined。本人のセッションからだけ読む。
 */
export function getFailedLoginsBefore(
  token: string | undefined,
  db: Db = getDb(),
  now: Date = new Date(),
): number | undefined {
  if (!token) return undefined;
  const row = db
    .prepare("SELECT failed_logins_before FROM sessions WHERE token = ? AND expires_at > ?")
    .get(token, now.toISOString()) as { failed_logins_before: number } | undefined;
  return row?.failed_logins_before;
}

/** ログイン後の失敗の知らせの文言。回数が 0 以下（または不明）なら出さない（undefined）。 */
export function formatFailedLoginNotice(count: number | undefined): string | undefined {
  if (count === undefined || Number.isNaN(count) || count < 1) return undefined;
  return `前回のログインのあと、パスワードを誤ったログインが ${count} 回ありました`;
}

export type LockNotice = {
  /** 前回のログインのあと、このログインまでにロックされた回数（1 以上）。 */
  count: number;
  /** 最後にロックされた日時（ISO 8601・UTC）。 */
  lastLockedAt: string;
};

/**
 * 有効なセッションの「ログインした時点で、前回のログインのあとにロックされた回数と最後の日時」を返す。
 * ログインした時点で決まり、そのあとのロックでは変わらない。ロックされていなければ null、期限切れ・不明なトークンは undefined。
 * 本人のセッションからだけ読む。
 */
export function getLockNotice(
  token: string | undefined,
  db: Db = getDb(),
  now: Date = new Date(),
): LockNotice | null | undefined {
  if (!token) return undefined;
  const row = db
    .prepare(
      "SELECT locks_before, last_locked_at_before FROM sessions WHERE token = ? AND expires_at > ?",
    )
    .get(token, now.toISOString()) as
    | { locks_before: number; last_locked_at_before: string | null }
    | undefined;
  if (!row) return undefined;
  if (row.locks_before < 1 || !row.last_locked_at_before) return null;
  return { count: row.locks_before, lastLockedAt: row.last_locked_at_before };
}

/** ログイン後のロックの知らせの文言。ロックされていない（null・不明）なら出さない（undefined）。 */
export function formatLockNotice(notice: LockNotice | null | undefined): string | undefined {
  if (!notice) return undefined;
  return `前回のログインのあと、ログインが ${notice.count} 回ロックされました（最後は ${formatJstDateTime(notice.lastLockedAt)}）`;
}

/**
 * 有効なセッションの「前回のログイン」（このセッションでログインする 1 つ前のログイン日時。ISO 8601・UTC）を返す。
 * 前回が無ければ null。期限切れ・不明なトークンは undefined。本人のセッションからだけ読む。
 */
export function getPreviousLogin(
  token: string | undefined,
  db: Db = getDb(),
  now: Date = new Date(),
): string | null | undefined {
  if (!token) return undefined;
  const row = db
    .prepare("SELECT previous_login_at FROM sessions WHERE token = ? AND expires_at > ?")
    .get(token, now.toISOString()) as { previous_login_at: string | null } | undefined;
  return row ? row.previous_login_at : undefined;
}

/** 前回のログインのヘッダーの表示。日時は日本時間の「YYYY/MM/DD HH:mm」、前回が無ければ「なし」。 */
export function formatPreviousLogin(previousLoginAt: string | null): string {
  if (!previousLoginAt) return "前回のログイン: なし";
  return `前回のログイン: ${formatJstDateTime(previousLoginAt)}`;
}

/** ISO 8601 の日時を、日本時間の「YYYY/MM/DD HH:mm」にする。 */
export function formatJstDateTime(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
}

/**
 * 有効なセッションの、ログインした時点の「前回のログイン」と「今回のログイン」の日時（ISO 8601・UTC）。
 * 期限切れ・不明なトークン・ログインの日時が記録されていない古いセッションは undefined。
 */
export function getLoginWindow(
  token: string | undefined,
  db: Db = getDb(),
  now: Date = new Date(),
): { previousLoginAt: string | null; loginAt: string } | undefined {
  if (!token) return undefined;
  const row = db
    .prepare(
      "SELECT previous_login_at, created_at FROM sessions WHERE token = ? AND expires_at > ?",
    )
    .get(token, now.toISOString()) as
    | { previous_login_at: string | null; created_at: string | null }
    | undefined;
  if (!row || !row.created_at) return undefined;
  return { previousLoginAt: row.previous_login_at, loginAt: row.created_at };
}
