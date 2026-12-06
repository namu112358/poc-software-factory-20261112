import { getDb, type Db } from "./db/index.ts";
import { TASK_PRIORITIES, isTaskPriority, type TaskPriority } from "./task-types.ts";

export type PriorityCount = Record<TaskPriority, number>;

export function countTasksByPriority(db: Db = getDb()): PriorityCount {
  const counts = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0])) as PriorityCount;
  const rows = db
    .prepare(
      "SELECT priority, COUNT(*) AS n FROM tasks WHERE archived = 0 AND deleted_at IS NULL GROUP BY priority",
    )
    .all() as { priority: string; n: number }[];
  for (const row of rows) {
    if (isTaskPriority(row.priority)) counts[row.priority] = Number(row.n);
  }
  return counts;
}
