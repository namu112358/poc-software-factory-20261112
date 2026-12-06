import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { countTasksByAssignee } from "../src/lib/assignee-count.ts";
import { createSession, getSessionUser } from "../src/lib/auth.ts";
import { openDb } from "../src/lib/db/index.ts";
import {
  completeTasks,
  createTask,
  deleteTask,
  restoreTask,
  updateTask,
} from "../src/lib/task-store.ts";
import { listUserOptions } from "../src/lib/users.ts";

function emptyDb() {
  const db = openDb(":memory:", { seed: false });
  db.prepare(
    "INSERT INTO users (id, name, password_hash) VALUES ('sato', '佐藤', 'x'), ('suzuki', '鈴木', 'x'), ('tanaka', '田中', 'x')",
  ).run();
  return db;
}

function addTask(db: ReturnType<typeof emptyDb>, assignee: string, status = "todo") {
  return createTask(
    { title: "t", status: status as "todo", assignee, dueDate: "2026-12-01", priority: "medium" },
    db,
  );
}

const countOf = (db: ReturnType<typeof emptyDb>, id: string) =>
  countTasksByAssignee(db).find((c) => c.id === id)?.count;

describe("担当者ごとの未完了のタスクの件数", () => {
  it("{ id, name, count } の形で、担当者の候補（GET /api/assignees）と同じ顔ぶれ・並びで返す", () => {
    const db = openDb();
    const counts = countTasksByAssignee(db);
    assert.deepEqual(
      counts.map(({ id, name }) => ({ id, name })),
      listUserOptions(db),
    );
    for (const c of counts) {
      assert.deepEqual(Object.keys(c).sort(), ["count", "id", "name"]);
      assert.equal(typeof c.count, "number");
    }
  });

  it("担当者ごとに数え、タスクを持たない人は 0 件で並ぶ", () => {
    const db = emptyDb();
    addTask(db, "sato");
    addTask(db, "sato", "in_progress");
    addTask(db, "suzuki");
    assert.deepEqual(countTasksByAssignee(db), [
      { id: "sato", name: "佐藤", count: 2 },
      { id: "suzuki", name: "鈴木", count: 1 },
      { id: "tanaka", name: "田中", count: 0 },
    ]);
  });

  it("完了したタスクは数えず、まとめて完了にすると減る", () => {
    const db = emptyDb();
    addTask(db, "sato", "done");
    const a = addTask(db, "sato");
    addTask(db, "sato");
    assert.equal(countOf(db, "sato"), 2);
    assert.equal(completeTasks([a.id], db).ok, true);
    assert.equal(countOf(db, "sato"), 1);
  });

  it("完了から戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, "sato", "done");
    assert.equal(countOf(db, "sato"), 0);
    updateTask(a.id, { status: "todo" }, db);
    assert.equal(countOf(db, "sato"), 1);
  });

  it("アーカイブしたタスクは数えず、戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, "sato");
    addTask(db, "sato");
    updateTask(a.id, { archived: true }, db);
    assert.equal(countOf(db, "sato"), 1);
    updateTask(a.id, { archived: false }, db);
    assert.equal(countOf(db, "sato"), 2);
  });

  it("削除したタスクは数えず、元に戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, "sato");
    addTask(db, "sato");
    assert.equal(deleteTask(a.id, "sato", db), "deleted");
    assert.equal(countOf(db, "sato"), 1);
    assert.equal(restoreTask(a.id, "sato", db), "restored");
    assert.equal(countOf(db, "sato"), 2);
  });

  it("担当を替えると、元の担当者から減り、新しい担当者に増える", () => {
    const db = emptyDb();
    const a = addTask(db, "sato");
    updateTask(a.id, { assignee: "suzuki" }, db);
    assert.equal(countOf(db, "sato"), 0);
    assert.equal(countOf(db, "suzuki"), 1);
  });

  it("ログインを停止した利用者は、担当者の候補と同じく並ばない", () => {
    const db = emptyDb();
    addTask(db, "tanaka");
    db.prepare("UPDATE users SET suspended_at = '2026-12-01T00:00:00Z' WHERE id = 'tanaka'").run();
    assert.deepEqual(
      countTasksByAssignee(db).map((c) => c.id),
      ["sato", "suzuki"],
    );
  });
});

describe("GET /api/assignee-count で 200 / 401 を分ける判定", () => {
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
