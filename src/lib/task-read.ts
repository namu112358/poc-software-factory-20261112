// タスクを読む処理（一覧・1 件・担当者）。書き込みは task-store.ts。
import { getDb, type Db } from "./db/index.ts";
import { addDays, DUE_SOON_DAYS, todayInJapan } from "./task-dates.ts";
import type {
  Assignee,
  Task,
  TaskFilter,
  TaskPriority,
  TaskSort,
  TaskStatus,
} from "./task-types.ts";

/** タスクに登場する担当者（重複なし）。 */
export function listAssignees(db: Db = getDb()): Assignee[] {
  return db
    .prepare(
      "SELECT DISTINCT u.id AS id, u.name AS name FROM tasks t JOIN users u ON u.id = t.assignee WHERE t.deleted_at IS NULL ORDER BY u.id",
    )
    .all() as Assignee[];
}

type TaskRow = {
  id: number;
  title: string;
  status: TaskStatus;
  assignee: string;
  due_date: string;
  priority: TaskPriority;
  estimate_minutes: number | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  memo: string;
  archived: number;
};

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    assignee: row.assignee,
    dueDate: row.due_date,
    priority: row.priority,
    estimateMinutes: row.estimate_minutes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    memo: row.memo,
    archived: row.archived === 1,
  };
}

/** 並び順ごとの ORDER BY。指定なし・作成順は ID 順。 */
function orderBySql(sort: TaskSort | undefined): string {
  if (sort === "priority") {
    return "ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, id";
  }
  if (sort === "due") {
    return "ORDER BY CASE WHEN status = 'done' THEN 1 ELSE 0 END, due_date IS NULL, due_date, CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, id";
  }
  return "ORDER BY id";
}

export function listTasks(filter: TaskFilter = {}, db: Db = getDb()): Task[] {
  const orderBy = orderBySql(filter.sort);
  const today = filter.today ?? todayInJapan();
  const rows = db
    .prepare(
      "SELECT id, title, status, assignee, due_date, priority, estimate_minutes, created_at, updated_at, completed_at, memo, archived FROM tasks WHERE deleted_at IS NULL AND (:includeArchived = 1 OR archived = 0) AND (:status IS NULL OR status = :status) AND (:assigneeCount = 0 OR (:assigneeNone = 1 AND assignee IS NULL) OR assignee IN (SELECT value FROM json_each(:assigneeIds))) AND (:tagCount = 0 OR (SELECT COUNT(DISTINCT g.name) FROM task_tags g WHERE g.task_id = tasks.id AND g.name IN (:tag0, :tag1, :tag2, :tag3, :tag4)) = :tagCount) AND (:due IS NULL OR (:due = 'none' AND (due_date IS NULL OR due_date = '')) OR (:due = 'overdue' AND due_date IS NOT NULL AND due_date <> '' AND due_date < :today) OR (:due = 'today' AND due_date IS NOT NULL AND due_date <> '' AND due_date <= :today) OR (:due = 'soon' AND due_date IS NOT NULL AND due_date <> '' AND due_date <= :soonEnd) OR (:due = 'week' AND due_date IS NOT NULL AND due_date <> '' AND due_date <= :weekEnd)) AND (:q IS NULL OR title LIKE :q ESCAPE '\\' OR memo LIKE :q ESCAPE '\\' OR (:qInComments = 1 AND EXISTS (SELECT 1 FROM comments c WHERE c.task_id = tasks.id AND c.deleted_at IS NULL AND c.body LIKE :q ESCAPE '\\'))) " +
        orderBy,
    )
    .all({
      status: filter.status ?? null,
      ...assigneeParams(filter),
      ...tagParams(filter),
      q: filter.q === undefined ? null : likePattern(filter.q),
      qInComments: filter.qInComments ? 1 : 0,
      includeArchived: filter.includeArchived ? 1 : 0,
      due: filter.due ?? null,
      today,
      weekEnd: addDays(today, 7),
      soonEnd: addDays(today, DUE_SOON_DAYS),
    }) as TaskRow[];
  return rows.map(toTask);
}

/** キーワードを、含むかどうかの LIKE のパターンにする。`%`・`_`・`\` はその文字そのものとして扱う。 */
function likePattern(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;
}

export function getTask(id: number, db: Db = getDb()): Task | undefined {
  const row = db
    .prepare(
      "SELECT id, title, status, assignee, due_date, priority, estimate_minutes, created_at, updated_at, completed_at, memo, archived FROM tasks WHERE id = ? AND deleted_at IS NULL",
    )
    .get(id) as TaskRow | undefined;
  return row && toTask(row);
}

/**
 * あるはずのタスクを返す（作った直後・書き込んだ直後・あることを確かめた後に読むとき）。無ければ例外を投げる。
 */
export function getExistingTask(id: number, db: Db = getDb()): Task {
  const task = getTask(id, db);
  if (!task) throw new Error(`タスク（ID: ${id}）が見つかりません`);
  return task;
}

/** 絞り込みのタグ（`tag` と `tags` を合わせ、重複を除いた先頭の 5 つ）を SQL のパラメータにする。付いていることを求めるタグの数が tagCount。 */
function tagParams(filter: {
  tag?: string;
  tags?: readonly string[];
}): Record<string, string | number | null> {
  const names = [
    ...new Set([...(filter.tag === undefined ? [] : [filter.tag]), ...(filter.tags ?? [])]),
  ].slice(0, 5);
  return {
    tagCount: names.length,
    tag0: names[0] ?? null,
    tag1: names[1] ?? null,
    tag2: names[2] ?? null,
    tag3: names[3] ?? null,
    tag4: names[4] ?? null,
  };
}

/** 絞り込みの担当者（`assignee` と `assignees` を合わせ、重複を除いたもの）を SQL のパラメータにする。担当者なし（`none`）は別に持つ。 */
function assigneeParams(filter: {
  assignee?: string;
  assignees?: readonly string[];
}): Record<string, string | number> {
  const ids = [
    ...new Set([
      ...(filter.assignee === undefined ? [] : [filter.assignee]),
      ...(filter.assignees ?? []),
    ]),
  ];
  return {
    assigneeCount: ids.length,
    assigneeNone: ids.includes("none") ? 1 : 0,
    assigneeIds: JSON.stringify(ids.filter((id) => id !== "none")),
  };
}
