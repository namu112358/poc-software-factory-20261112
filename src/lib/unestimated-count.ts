import { getDb, type Db } from "./db/index.ts";

export function countUnestimatedTasks(db: Db = getDb()): number {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS n FROM tasks WHERE deleted_at IS NULL AND archived = 0 AND status <> 'done' AND estimate_minutes IS NULL",
    )
    .get() as { n: number };
  return Number(row.n);
}
