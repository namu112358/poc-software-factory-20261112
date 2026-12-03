import { formatLeaveNote, listLeaveEndDates, listUpcomingLeaveEndDates } from "./absence.ts";
import { getDb, type Db } from "./db/index.ts";
import { todayInJapan } from "./task-dates.ts";
import type { UserRole } from "./user-role.ts";

export type MemberOpenTask = { id: number; title: string; label: string };
/** leaveUntil は、今日（日本時間）が休みの期間に入っていれば、その終了日（YYYY-MM-DD）。休みでなければ null。 */
export type MemberRow = {
  id: string;
  name: string;
  openCount: number;
  overdueCount: number;
  tasks: MemberOpenTask[];
  leaveUntil: string | null;
  /** ログインを停止しているか（#522）。 */
  suspended: boolean;
  /** 役割（#524）。 */
  role: UserRole;
  /** 仮のパスワードのままか（#566）。 */
  mustChangePassword: boolean;
};

const TITLE_MAX = 10;

/** 題名が 10 文字を超えるときは、先頭の 10 文字の後に「…」を付ける（絵文字などは 1 文字として数える）。 */
export function truncateTitle(title: string): string {
  const chars = Array.from(title);
  return chars.length > TITLE_MAX ? `${chars.slice(0, TITLE_MAX).join("")}…` : title;
}

/**
 * メンバーごとの、担当している未完了（完了以外）で、アーカイブしていないタスク。メンバーはユーザー ID 順、タスクは期限の早い順。
 * ログインを停止したメンバーも含め、`suspended` で分かるようにする（#522）。仮のパスワードのままかは `mustChangePassword`（#566）。
 */
export function listMemberWorkload(db: Db = getDb(), today: string = todayInJapan()): MemberRow[] {
  const users = db
    .prepare("SELECT id, name, suspended_at, role, must_change_password FROM users ORDER BY id")
    .all() as {
    id: string;
    name: string;
    suspended_at: string | null;
    role: string;
    must_change_password: number;
  }[];
  const tasks = db
    .prepare(
      "SELECT id, title, assignee, due_date AS dueDate FROM tasks WHERE status <> 'done' AND archived = 0 AND deleted_at IS NULL AND assignee IS NOT NULL ORDER BY due_date IS NULL, due_date, id",
    )
    .all() as { id: number; title: string; assignee: string; dueDate: string | null }[];
  const leaveEndDates = listLeaveEndDates(db, today);
  return users.map((u) => {
    const own = tasks.filter((t) => t.assignee === u.id);
    const mine = own.map((t) => ({ id: t.id, title: t.title, label: truncateTitle(t.title) }));
    const overdueCount = own.filter((t) => t.dueDate !== null && t.dueDate < today).length;
    return {
      id: u.id,
      name: u.name,
      openCount: mine.length,
      overdueCount,
      tasks: mine,
      leaveUntil: leaveEndDates.get(u.id) ?? null,
      suspended: u.suspended_at !== null,
      role: u.role === "coordinator" ? "coordinator" : "member",
      mustChangePassword: u.must_change_password === 1,
    };
  });
}

/** 期限切れの件数の多い順、同じなら未完了の件数の多い順、それも同じなら今の順（ID 順）に並べた新しい配列。 */
export function sortMembersByOverdue<
  T extends Pick<MemberRow, "id" | "openCount" | "overdueCount">,
>(members: T[]): T[] {
  return [...members].sort(
    (a, b) =>
      b.overdueCount - a.overdueCount ||
      b.openCount - a.openCount ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/**
 * 担当者の選択肢の文言。「佐藤（未完了 5・期限切れ 1）」。期限切れが 0 件なら「佐藤（未完了 5）」。
 * 休みがあれば末尾に「（休み: 11/20 まで）」を付ける（知らせるだけで、選ぶことは止めない）。
 */
export function formatAssigneeOption(
  m: Pick<MemberRow, "name" | "openCount" | "overdueCount"> & { leaveUntil?: string | null },
): string {
  const overdue = m.overdueCount > 0 ? `・期限切れ ${m.overdueCount}` : "";
  const leave = m.leaveUntil ? formatLeaveNote(m.leaveUntil) : "";
  return `${m.name}（未完了 ${m.openCount}${overdue}）${leave}`;
}

export type AssigneeOption = { id: string; name: string; label: string };

/** ログインを停止したメンバーの名前に付ける印。 */
export const SUSPENDED_MARK = "（停止中）";

/** 担当者の名前の表示。ログインを停止した人には「（停止中）」を付ける（#538）。 */
export function withSuspendedMark(name: string, suspended: boolean): string {
  return suspended ? `${name}${SUSPENDED_MARK}` : name;
}

/** ログインを停止している利用者の ID の集合（一覧の担当者の欄に印を付けるため）。 */
export function listSuspendedUserIds(db: Db = getDb()): Set<string> {
  const rows = db.prepare("SELECT id FROM users WHERE suspended_at IS NOT NULL").all() as {
    id: string;
  }[];
  return new Set(rows.map((r) => r.id));
}

/**
 * 担当者の選択肢（id・name・件数つきの label）。件数はメンバーの一覧と同じ数え方。並びはユーザー ID 順。
 * 休みは、休み中の人に加えて、これから始まる休みを登録している人にも付ける（先の休みに気づかず割り当てないため。#437）。
 * ログインを停止したメンバーは出さない（#522）。ただし keepAssignee（編集するタスクの今の担当者）が停止していれば、
 * その人だけを「（停止中）」付きで残す（選択肢に無いと、保存したときに知らないうちに別の人に替わるため）。
 */
export function listAssigneeOptions(
  db: Db = getDb(),
  today: string = todayInJapan(),
  keepAssignee?: string,
): AssigneeOption[] {
  const leaveEndDates = listUpcomingLeaveEndDates(db, today);
  return listMemberWorkload(db, today)
    .filter((m) => !m.suspended || m.id === keepAssignee)
    .map((m) => ({
      id: m.id,
      name: m.name,
      label: m.suspended
        ? withSuspendedMark(m.name, true)
        : formatAssigneeOption({ ...m, leaveUntil: leaveEndDates.get(m.id) ?? null }),
    }));
}
