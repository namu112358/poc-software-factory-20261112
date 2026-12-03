// 延長の申請の一覧（承認待ち・自分が出した申請）と、その表示。申請・判断・取り下げは extensions.ts。
import { getDb, type Db } from "./db/index.ts";
import type { ExtensionStatus } from "./extensions.ts";

/** 今の期限が希望の期限以降で、承認しても期限が変わらないか（YYYY-MM-DD の文字列で比べる）。 */
export function isAlreadyExtended(currentDueDate: string, newDueDate: string): boolean {
  return currentDueDate >= newDueDate;
}

export type PendingExtensionRow = {
  id: number;
  taskId: number;
  taskTitle: string;
  requester: string; // 申請者の ID
  requesterName: string; // 申請者の表示名（利用者が見つからなければ ID）
  currentDueDate: string; // タスクの今の期限 YYYY-MM-DD
  newDueDate: string; // 希望の期限 YYYY-MM-DD
  alreadyExtended: boolean; // 今の期限がすでに希望の期限以降（承認しても期限は変わらない）
  reason: string;
  createdAt: string; // ISO 8601（UTC）
};

/** 承認待ち（pending）の延長申請を、申請の古い順に返す。タスクの題名・今の期限・申請者の名前つき。 */
export function listPendingExtensions(db: Db = getDb()): PendingExtensionRow[] {
  const rows = db
    .prepare(
      `SELECT e.id, e.task_id, t.title, e.requester, u.name AS requester_name, t.due_date, e.new_due_date, e.reason, e.created_at
       FROM due_date_extensions e
       JOIN tasks t ON t.id = e.task_id
       LEFT JOIN users u ON u.id = e.requester
       WHERE e.status = 'pending' AND t.deleted_at IS NULL
       ORDER BY e.created_at, e.id`,
    )
    .all() as {
    id: number;
    task_id: number;
    title: string;
    requester: string;
    requester_name: string | null;
    due_date: string;
    new_due_date: string;
    reason: string;
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    taskTitle: r.title,
    requester: r.requester,
    requesterName: r.requester_name ?? r.requester,
    currentDueDate: r.due_date,
    newDueDate: r.new_due_date,
    alreadyExtended: isAlreadyExtended(r.due_date, r.new_due_date),
    reason: r.reason,
    createdAt: r.created_at,
  }));
}

/** 申請日時の表示。日本時間の「YYYY/MM/DD HH:mm」。 */
export function formatExtensionRequestedAt(iso: string): string {
  const p = Object.fromEntries(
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
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

export const MY_EXTENSIONS_DAYS = 30;

export type MyExtensionRow = {
  id: number;
  taskId: number;
  taskTitle: string;
  newDueDate: string; // 希望の期限 YYYY-MM-DD
  status: ExtensionStatus;
  createdAt: string; // ISO 8601（UTC）
  decidedByName: string | null; // 判断した人の表示名（利用者が見つからなければ ID）。判断前・不明なら null
  decidedAt: string | null; // ISO 8601（UTC）。判断前・不明なら null
};

/** 自分が出した延長申請を、直近 30 日分、申請の新しい順に返す（承認待ち・承認・却下のすべて）。 */
export function listMyExtensions(
  userId: string,
  db: Db = getDb(),
  now: Date = new Date(),
): MyExtensionRow[] {
  const since = new Date(now.getTime() - MY_EXTENSIONS_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const rows = db
    .prepare(
      `SELECT e.id, e.task_id, t.title, e.new_due_date, e.status, e.created_at, e.decided_by, d.name AS decided_by_name, e.decided_at
       FROM due_date_extensions e
       JOIN tasks t ON t.id = e.task_id
       LEFT JOIN users d ON d.id = e.decided_by
       WHERE e.requester = ? AND e.created_at >= ? AND t.deleted_at IS NULL
       ORDER BY e.created_at DESC, e.id DESC`,
    )
    .all(userId, since) as {
    id: number;
    task_id: number;
    title: string;
    new_due_date: string;
    status: ExtensionStatus;
    created_at: string;
    decided_by: string | null;
    decided_by_name: string | null;
    decided_at: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    taskTitle: r.title,
    newDueDate: r.new_due_date,
    status: r.status,
    createdAt: r.created_at,
    decidedByName: r.decided_by === null ? null : (r.decided_by_name ?? r.decided_by),
    decidedAt: r.decided_at,
  }));
}

const EXTENSION_STATUS_LABEL: Record<ExtensionStatus, string> = {
  pending: "承認待ち",
  approved: "承認",
  rejected: "却下",
};

/** 申請の結果の日本語表示。 */
export function extensionStatusLabel(status: ExtensionStatus): string {
  return EXTENSION_STATUS_LABEL[status];
}

export const LONG_WAIT_HOURS = 48;
const HOUR_MS = 60 * 60 * 1000;

/** 申請から 48 時間以上たっていれば、待っている日数（切り捨て）を返す。48 時間に満たなければ null。UTC の時刻で比べる。 */
export function longWaitDays(createdAt: string, now: Date = new Date()): number | null {
  const elapsed = now.getTime() - new Date(createdAt).getTime();
  if (Number.isNaN(elapsed) || elapsed < LONG_WAIT_HOURS * HOUR_MS) return null;
  return Math.floor(elapsed / (24 * HOUR_MS));
}

/** 承認待ちの申請のうち、48 時間以上待っているものの数。 */
export function countLongWaiting(createdAts: string[], now: Date = new Date()): number {
  return createdAts.filter((c) => longWaitDays(c, now) !== null).length;
}
