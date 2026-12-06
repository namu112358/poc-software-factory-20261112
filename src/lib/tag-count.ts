import { getDb, type Db } from "./db/index.ts";

export type TagTaskCount = { tag: string; count: number };

export function countTasksByTag(db: Db = getDb()): TagTaskCount[] {
  const rows = db
    .prepare(
      "SELECT g.name AS tag, COUNT(*) AS n FROM task_tags g JOIN tasks t ON t.id = g.task_id WHERE t.archived = 0 AND t.deleted_at IS NULL AND t.status <> 'done' GROUP BY g.name ORDER BY n DESC, g.name ASC",
    )
    .all() as { tag: string; n: number }[];
  return rows.map((row) => ({ tag: row.tag, count: Number(row.n) }));
}
