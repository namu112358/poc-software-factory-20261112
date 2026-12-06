import { getDb, type Db } from "./db/index.ts";
import { listUserOptions } from "./users.ts";

export type AssigneeCount = { id: string; name: string; count: number };

export function countTasksByAssignee(db: Db = getDb()): AssigneeCount[] {
  const rows = db
    .prepare(
      "SELECT assignee, COUNT(*) AS n FROM tasks WHERE archived = 0 AND deleted_at IS NULL AND status != 'done' GROUP BY assignee",
    )
    .all() as { assignee: string; n: number }[];
  const byAssignee = new Map(rows.map((row) => [row.assignee, Number(row.n)]));
  return listUserOptions(db).map(({ id, name }) => ({ id, name, count: byAssignee.get(id) ?? 0 }));
}
