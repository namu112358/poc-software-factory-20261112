import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { updateTasks } from "../src/lib/bulk-update.ts";
import { openDb, type Db } from "../src/lib/db/index.ts";
import { listTasks } from "../src/lib/task-read.ts";
import {
  completeTasks,
  createTask,
  deleteTask,
  duplicateTask,
  restoreTask,
  updateTask,
} from "../src/lib/task-store.ts";
import type { TaskStatus } from "../src/lib/task-types.ts";
import { countUnestimatedTasks } from "../src/lib/unestimated-count.ts";

const T0 = new Date("2026-11-12T03:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function emptyDb(): Db {
  const db = openDb(":memory:", { seed: false });
  db.prepare(
    "INSERT INTO users (id, name, password_hash) VALUES ('sato', '佐藤', 'x'), ('suzuki', '鈴木', 'x')",
  ).run();
  return db;
}

function add(
  db: Db,
  status: TaskStatus,
  estimateMinutes: number | null,
  assignee = "sato",
): number {
  return createTask({ title: "t", status, assignee, dueDate: "2026-12-01", estimateMinutes }, db)
    .id;
}

describe("見積もりが入っていないタスクの数（GET /api/unestimated-count）", () => {
  it("見積もりが空のタスクだけを数え、見積もりのあるタスクは数えない", () => {
    const db = emptyDb();
    add(db, "todo", null);
    add(db, "todo", null);
    add(db, "todo", 30);
    add(db, "in_progress", 1);
    assert.equal(countUnestimatedTasks(db), 2);
  });

  it("未着手と進行中の両方を数える", () => {
    const db = emptyDb();
    add(db, "todo", null);
    add(db, "in_progress", null);
    assert.equal(countUnestimatedTasks(db), 2);
  });

  it("タスクが 1 件も無いときは 0", () => {
    assert.equal(countUnestimatedTasks(openDb(":memory:", { seed: false })), 0);
  });

  it("見積もりの無いタスクが無ければ 0（数値で返す）", () => {
    const db = emptyDb();
    add(db, "todo", 60);
    add(db, "done", null);
    const count = countUnestimatedTasks(db);
    assert.equal(typeof count, "number");
    assert.equal(count, 0);
  });

  it("シードの DB で、一覧から数えた件数と一致する", () => {
    const db = openDb();
    const expected = listTasks({}, db).filter(
      (t) => t.status !== "done" && t.estimateMinutes === null,
    ).length;
    assert.equal(countUnestimatedTasks(db), expected);
  });

  it("担当者に関係なく、全員のタスクを数える", () => {
    const db = emptyDb();
    add(db, "todo", null, "sato");
    add(db, "todo", null, "suzuki");
    assert.equal(countUnestimatedTasks(db), 2);
  });

  it("見積もりを入れると数えず、空に戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "todo", null);
    updateTask(id, { estimateMinutes: 45 }, db);
    assert.equal(countUnestimatedTasks(db), 0);
    updateTask(id, { estimateMinutes: null }, db);
    assert.equal(countUnestimatedTasks(db), 1);
  });

  it("完了したタスクは数えず、未着手・進行中に戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "todo", null);
    add(db, "done", null);
    updateTask(id, { status: "done" }, db);
    assert.equal(countUnestimatedTasks(db), 0);
    updateTask(id, { status: "in_progress" }, db);
    assert.equal(countUnestimatedTasks(db), 1);
  });

  it("まとめて完了にしたタスク・まとめて変更で完了にしたタスクも数えない", () => {
    const db = emptyDb();
    const a = add(db, "todo", null);
    const b = add(db, "in_progress", null);
    add(db, "todo", null);
    assert.equal(completeTasks([a], db).ok, true);
    assert.equal(updateTasks([b], { status: "done" }, db).ok, true);
    assert.equal(countUnestimatedTasks(db), 1);
    assert.equal(updateTasks([a, b], { status: "todo" }, db).ok, true);
    assert.equal(countUnestimatedTasks(db), 3);
  });

  it("アーカイブしたタスクは数えず、戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "todo", null);
    updateTask(id, { archived: true }, db);
    assert.equal(countUnestimatedTasks(db), 0);
    updateTask(id, { archived: false }, db);
    assert.equal(countUnestimatedTasks(db), 1);
  });

  it("削除したタスクは数えず、元に戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "todo", null);
    add(db, "todo", null);
    assert.equal(deleteTask(id, "sato", db, T0), "deleted");
    assert.equal(countUnestimatedTasks(db), 1);
    assert.equal(restoreTask(id, "sato", db, new Date(T0.getTime() + DAY)), "restored");
    assert.equal(countUnestimatedTasks(db), 2);
  });

  it("アーカイブ済み・完了のタスクを消しても、数は変わらない", () => {
    const db = emptyDb();
    const archived = add(db, "todo", null);
    updateTask(archived, { archived: true }, db);
    const done = add(db, "done", null);
    add(db, "todo", null);
    assert.equal(countUnestimatedTasks(db), 1);
    assert.equal(deleteTask(archived, "sato", db, T0), "deleted");
    assert.equal(deleteTask(done, "sato", db, T0), "deleted");
    assert.equal(countUnestimatedTasks(db), 1);
  });

  it("見積もりの無いタスクを複製すると、複製したタスクも数える", () => {
    const db = emptyDb();
    const id = add(db, "todo", null);
    const copy = duplicateTask(id, db);
    assert.ok(copy);
    assert.equal(copy.estimateMinutes, null);
    assert.equal(countUnestimatedTasks(db), 2);
  });
});
