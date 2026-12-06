import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createSession, getSessionUser } from "../src/lib/auth.ts";
import { openDb, type Db } from "../src/lib/db/index.ts";
import { countOverdueTasks, listOverdueTasks } from "../src/lib/overdue.ts";
import { createTask, deleteTask, restoreTask, updateTask } from "../src/lib/task-store.ts";
import type { TaskStatus } from "../src/lib/task-types.ts";

const TODAY = "2026-11-12";
const T0 = new Date("2026-11-12T03:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

function emptyDb(): Db {
  const db = openDb(":memory:", { seed: false });
  db.prepare("INSERT INTO users (id, name, password_hash) VALUES ('sato', '佐藤', 'x')").run();
  return db;
}

function add(db: Db, dueDate: string, status: TaskStatus = "todo"): number {
  return createTask({ title: "t", status, assignee: "sato", dueDate }, db).id;
}

describe("期限切れのタスクの数（GET /api/overdue-count）", () => {
  it("期限切れが無ければ 0", () => {
    const db = emptyDb();
    assert.equal(countOverdueTasks(db, TODAY), 0);
    add(db, TODAY);
    add(db, "2026-11-13");
    assert.equal(countOverdueTasks(db, TODAY), 0);
  });

  it("期限が今日より前の未完了だけを数える（今日・これから・完了は数えない）", () => {
    const db = emptyDb();
    add(db, "2026-11-11");
    add(db, "2026-11-01", "in_progress");
    add(db, "2026-11-01", "done");
    add(db, TODAY);
    add(db, "2026-11-13");
    assert.equal(countOverdueTasks(db, TODAY), 2);
  });

  it("日付が変わると、期限が昨日になったタスクを数える", () => {
    const db = emptyDb();
    add(db, TODAY);
    assert.equal(countOverdueTasks(db, TODAY), 0);
    assert.equal(countOverdueTasks(db, "2026-11-13"), 1);
  });

  it("完了にすると数えず、未着手に戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "2026-11-01");
    updateTask(id, { status: "done" }, db);
    assert.equal(countOverdueTasks(db, TODAY), 0);
    updateTask(id, { status: "todo" }, db);
    assert.equal(countOverdueTasks(db, TODAY), 1);
  });

  it("アーカイブしたタスクは数えず、戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "2026-11-01");
    updateTask(id, { archived: true }, db);
    assert.equal(countOverdueTasks(db, TODAY), 0);
    updateTask(id, { archived: false }, db);
    assert.equal(countOverdueTasks(db, TODAY), 1);
  });

  it("削除したタスクは数えず、元に戻すと再び数える", () => {
    const db = emptyDb();
    const id = add(db, "2026-11-01");
    add(db, "2026-11-02");
    assert.equal(deleteTask(id, "sato", db, T0), "deleted");
    assert.equal(countOverdueTasks(db, TODAY), 1);
    assert.equal(restoreTask(id, "sato", db, new Date(T0.getTime() + DAY)), "restored");
    assert.equal(countOverdueTasks(db, TODAY), 2);
  });

  it("シードの DB で、期限切れの一覧（/overdue）の件数と一致する", () => {
    const db = openDb();
    assert.equal(countOverdueTasks(db, TODAY), listOverdueTasks(db, TODAY).length);
  });
});

describe("GET /api/overdue-count で 200 / 401 を分ける判定", () => {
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
