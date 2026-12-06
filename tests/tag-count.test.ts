import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createSession, getSessionUser } from "../src/lib/auth.ts";
import { openDb } from "../src/lib/db/index.ts";
import { countTasksByTag } from "../src/lib/tag-count.ts";
import { addTag, renameTag } from "../src/lib/tags.ts";
import {
  completeTasks,
  createTask,
  deleteTask,
  restoreTask,
  updateTask,
} from "../src/lib/task-store.ts";

function emptyDb() {
  const db = openDb(":memory:", { seed: false });
  db.prepare("INSERT INTO users (id, name, password_hash) VALUES ('sato', '佐藤', 'x')").run();
  return db;
}

function addTask(db: ReturnType<typeof emptyDb>, tags: string[], status = "todo") {
  const task = createTask(
    {
      title: "t",
      status: status as "todo",
      assignee: "sato",
      dueDate: "2026-12-01",
      priority: "medium",
    },
    db,
  );
  for (const tag of tags) addTag(task.id, tag, db);
  return task;
}

const countOf = (db: ReturnType<typeof emptyDb>, tag: string) =>
  countTasksByTag(db).find((c) => c.tag === tag)?.count;

describe("タグごとの未完了のタスクの件数", () => {
  it("{ tag, count } の形で、タグごとに数える", () => {
    const db = emptyDb();
    addTask(db, ["急ぎ", "作業"]);
    addTask(db, ["急ぎ"], "in_progress");
    const counts = countTasksByTag(db);
    assert.deepEqual(counts, [
      { tag: "急ぎ", count: 2 },
      { tag: "作業", count: 1 },
    ]);
    for (const c of counts) assert.equal(typeof c.count, "number");
  });

  it("未完了の件数の多い順、同じ件数なら名前の昇順で並ぶ", () => {
    const db = emptyDb();
    addTask(db, ["b", "a", "c"]);
    addTask(db, ["c"]);
    addTask(db, ["c"]);
    addTask(db, ["b"]);
    assert.deepEqual(countTasksByTag(db), [
      { tag: "c", count: 3 },
      { tag: "b", count: 2 },
      { tag: "a", count: 1 },
    ]);
  });

  it("完了を含む件数の順ではなく、未完了の件数の順で並ぶ", () => {
    const db = emptyDb();
    for (let i = 0; i < 5; i++) addTask(db, ["急ぎ"], "done");
    addTask(db, ["急ぎ"]);
    addTask(db, ["作業"]);
    addTask(db, ["作業"]);
    assert.deepEqual(
      countTasksByTag(db).map((c) => c.tag),
      ["作業", "急ぎ"],
    );
  });

  it("未完了のタスクが無いタグは返さない", () => {
    const db = emptyDb();
    addTask(db, ["急ぎ"], "done");
    addTask(db, ["作業"]);
    assert.deepEqual(countTasksByTag(db), [{ tag: "作業", count: 1 }]);
    assert.deepEqual(countTasksByTag(emptyDb()), []);
  });

  it("完了したタスクは数えず、まとめて完了にすると減り、戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, ["急ぎ"]);
    addTask(db, ["急ぎ"]);
    assert.equal(countOf(db, "急ぎ"), 2);
    assert.equal(completeTasks([a.id], db).ok, true);
    assert.equal(countOf(db, "急ぎ"), 1);
    updateTask(a.id, { status: "todo" }, db);
    assert.equal(countOf(db, "急ぎ"), 2);
  });

  it("アーカイブしたタスクは数えず、戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, ["急ぎ"]);
    addTask(db, ["急ぎ"]);
    updateTask(a.id, { archived: true }, db);
    assert.equal(countOf(db, "急ぎ"), 1);
    updateTask(a.id, { archived: false }, db);
    assert.equal(countOf(db, "急ぎ"), 2);
  });

  it("削除したタスクは数えず、元に戻すと再び数える", () => {
    const db = emptyDb();
    const a = addTask(db, ["急ぎ"]);
    addTask(db, ["急ぎ"]);
    assert.equal(deleteTask(a.id, "sato", db), "deleted");
    assert.equal(countOf(db, "急ぎ"), 1);
    assert.equal(restoreTask(a.id, "sato", db), "restored");
    assert.equal(countOf(db, "急ぎ"), 2);
  });

  it("タグを付け替えると、件数も付け替え先に移る", () => {
    const db = emptyDb();
    addTask(db, ["急ぎ"]);
    assert.equal(renameTag("急ぎ", "至急", db).ok, true);
    assert.deepEqual(countTasksByTag(db), [{ tag: "至急", count: 1 }]);
  });
});

describe("GET /api/tag-count で 200 / 401 を分ける判定", () => {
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
