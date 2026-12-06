import { getDb, type Db } from "./db/index.ts";
import { withSuspendedMark } from "./members.ts";
import { todayInJapan } from "./task-dates.ts";

export type OverdueRow = {
  id: number;
  title: string;
  assigneeName: string; // 担当者がいないときは「—」。ログインを停止した人には「（停止中）」が付く
  dueDate: string; // YYYY-MM-DD
  daysOverdue: number;
  label: string; // 「3 日超過」
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** 期限（YYYY-MM-DD）から今日（日本時間）までに過ぎた日数。 */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.round((Date.parse(today) - Date.parse(dueDate)) / MS_PER_DAY);
}

export function countOverdueTasks(db: Db = getDb(), today: string = todayInJapan()): number {
  return listOverdueTasks(db, today).length;
}

/** 期限が今日（日本時間）より前で、完了以外で、アーカイブしていないタスク。何日過ぎたかの多い順（同じなら ID 順）。 */
export function listOverdueTasks(db: Db = getDb(), today: string = todayInJapan()): OverdueRow[] {
  const rows = db
    .prepare(
      `SELECT t.id AS id, t.title AS title, t.due_date AS dueDate, u.name AS assigneeName, u.suspended_at AS suspendedAt
       FROM tasks t LEFT JOIN users u ON u.id = t.assignee
       WHERE t.status <> 'done' AND t.archived = 0 AND t.deleted_at IS NULL AND t.due_date < ?
       ORDER BY t.due_date, t.id`,
    )
    .all(today) as {
    id: number;
    title: string;
    dueDate: string;
    assigneeName: string | null;
    suspendedAt: string | null;
  }[];
  return rows.map((r) => {
    const days = daysOverdue(r.dueDate, today);
    return {
      id: r.id,
      title: r.title,
      assigneeName:
        r.assigneeName === null ? "—" : withSuspendedMark(r.assigneeName, r.suspendedAt !== null),
      dueDate: r.dueDate,
      daysOverdue: days,
      label: `${days} 日超過`,
    };
  });
}
