import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createSession, getSessionUser } from "../src/lib/auth.ts";
import { openDb } from "../src/lib/db/index.ts";
import { countTasksByPriority } from "../src/lib/priority-count.ts";
import { listTasks } from "../src/lib/task-read.ts";
import {
  completeTasks,
  createTask,
  deleteTask,
  duplicateTask,
  restoreTask,
  updateTask,
} from "../src/lib/task-store.ts";
import type { TaskPriority } from "../src/lib/task-types.ts";

function emptyDb() {
  const db = openDb(":memory:", { seed: false });
  db.prepare(
    "INSERT INTO users (id, name, password_hash) VALUES ('sato', '佐藤', 'x'), ('suzuki', '鈴木', 'x')",
  ).run();
  return db;
}

function addTask(db: ReturnType<typeof emptyDb>, priority: TaskPriority, assignee = "sato") {
  return createTask({ title: "t", status: "todo", assignee, dueDate: "2026-12-01", priority }, db);
}

describe("優先度ごとのタスク数", () => {
  it("high・medium・low の 3 つのキーだけを、数値で返す", () => {
    const counts = countTasksByPriority(openDb());
    assert.deepEqual(Object.keys(counts).sort(), ["high", "low", "medium"]);
    for (const n of Object.values(counts)) assert.equal(typeof n, "number");
  });

  it("各優先度の件数が、アーカイブしていないタスクの件数と一致する", () => {
    const db = openDb();
    const tasks = listTasks({}, db);
    assert.deepEqual(countTasksByPriority(db), {
      high: tasks.filter((t) => t.priority === "high").length,
      medium: tasks.filter((t) => t.priority === "medium").length,
      low: tasks.filter((t) => t.priority === "low").length,
    });
  });

  it("優先度ごとに分けて数える", () => {
    const db = emptyDb();
    addTask(db, "high");
    addTask(db, "medium");
    addTask(db, "medium");
    addTask(db, "low");
    addTask(db, "low");
    addTask(db, "low");
    assert.deepEqual(countTasksByPriority(db), { high: 1, medium: 2, low: 3 });
  });

  it("タスクが 1 件も無いときは、3 つとも 0", () => {
    assert.deepEqual(countTasksByPriority(openDb(":memory:", { seed: false })), {
      high: 0,
      medium: 0,
      low: 0,
    });
  });

  it("0 件の優先度もキーを省かず 0 で返す", () => {
    const db = emptyDb();
    addTask(db, "high");
    addTask(db, "high");
    assert.deepEqual(countTasksByPriority(db), { high: 2, medium: 0, low: 0 });
  });

  it("アーカイブしたタスクは数えず、戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, "high");
    const b = addTask(db, "medium");
    addTask(db, "low");
    updateTask(a.id, { archived: true }, db);
    updateTask(b.id, { archived: true }, db);
    assert.deepEqual(countTasksByPriority(db), { high: 0, medium: 0, low: 1 });
    updateTask(b.id, { archived: false }, db);
    assert.deepEqual(countTasksByPriority(db), { high: 0, medium: 1, low: 1 });
  });

  it("削除したタスクは数えず、元に戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, "high");
    addTask(db, "high");
    addTask(db, "low");
    assert.equal(deleteTask(a.id, "sato", db), "deleted");
    assert.deepEqual(countTasksByPriority(db), { high: 1, medium: 0, low: 1 });
    assert.equal(restoreTask(a.id, "sato", db), "restored");
    assert.deepEqual(countTasksByPriority(db), { high: 2, medium: 0, low: 1 });
  });

  it("優先度を変えると、元の優先度から減り、新しい優先度に増える", () => {
    const db = emptyDb();
    const a = addTask(db, "low");
    addTask(db, "low");
    updateTask(a.id, { priority: "high" }, db);
    assert.deepEqual(countTasksByPriority(db), { high: 1, medium: 0, low: 1 });
    updateTask(a.id, { priority: "low" }, db);
    assert.deepEqual(countTasksByPriority(db), { high: 0, medium: 0, low: 2 });
  });

  it("複製したタスクも数える", () => {
    const db = emptyDb();
    const a = addTask(db, "high");
    duplicateTask(a.id, db);
    assert.deepEqual(countTasksByPriority(db), { high: 2, medium: 0, low: 0 });
  });

  it("ステータスに関係なく数え、まとめて完了にしても件数は変わらない", () => {
    const db = emptyDb();
    const a = addTask(db, "high");
    const b = addTask(db, "medium");
    const before = countTasksByPriority(db);
    assert.equal(completeTasks([a.id, b.id], db).ok, true);
    assert.deepEqual(countTasksByPriority(db), before);
    assert.deepEqual(before, { high: 1, medium: 1, low: 0 });
  });

  it("担当者に関係なく、全員のタスクを数える", () => {
    const db = emptyDb();
    addTask(db, "high", "sato");
    addTask(db, "high", "suzuki");
    assert.equal(countTasksByPriority(db).high, 2);
  });
});

describe("GET /api/priority-count で 200 / 401 を分ける判定", () => {
  const now = new Date("2026-12-06T00:00:00Z");

  it("有効なセッションならログイン済み（200 側）", () => {
    const db = openDb();
    const token = createSession("sato", db, now);
    assert.equal(getSessionUser(token, db, now)?.id, "sato");
  });

  it("Cookie が無い・不明なトークンなら未ログイン（401 側）", () => {
    const db = openDb();
    assert.equal(getSessionUser(undefined, db, now), undefined);
    assert.equal(getSessionUser("unknown", db, now), undefined);
  });
});
