import { isPlainObject, unknownFieldErrors } from "./body-fields.ts";
import { getDb, type Db } from "./db/index.ts";
import { getTask } from "./task-read.ts";
import type { Task, ValidationResult } from "./task-types.ts";
import { isCoordinator } from "./users.ts";
import { isValidDate } from "./valid-date.ts";

// 一覧とその表示は extension-lists.ts に置き、今までどおりこのファイルからも読めるようにする。
export {
  LONG_WAIT_HOURS,
  MY_EXTENSIONS_DAYS,
  countLongWaiting,
  extensionStatusLabel,
  formatExtensionRequestedAt,
  isAlreadyExtended,
  listMyExtensions,
  listPendingExtensions,
  longWaitDays,
  type MyExtensionRow,
  type PendingExtensionRow,
} from "./extension-lists.ts";

export type ExtensionStatus = "pending" | "approved" | "rejected";

export type Extension = {
  id: number;
  taskId: number;
  requester: string;
  newDueDate: string; // YYYY-MM-DD
  reason: string;
  status: ExtensionStatus;
  createdAt: string; // ISO 8601（UTC）
  decidedBy: string | null;
  decidedAt: string | null; // ISO 8601（UTC）
};

type ExtensionRow = {
  id: number;
  task_id: number;
  requester: string;
  new_due_date: string;
  reason: string;
  status: ExtensionStatus;
  created_at: string;
  decided_by: string | null;
  decided_at: string | null;
};

const SELECT =
  "SELECT id, task_id, requester, new_due_date, reason, status, created_at, decided_by, decided_at FROM due_date_extensions";

function toExtension(row: ExtensionRow): Extension {
  return {
    id: row.id,
    taskId: row.task_id,
    requester: row.requester,
    newDueDate: row.new_due_date,
    reason: row.reason,
    status: row.status,
    createdAt: row.created_at,
    decidedBy: row.decided_by,
    decidedAt: row.decided_at,
  };
}

export const EXTENSION_REASON_MAX_LENGTH = 500;

export const EXTENSION_NOT_AFTER_MESSAGE = "希望の期限は、今の期限より後の日付にしてください";

/** 希望の期限の誤りの文言。正しければ undefined。 */
function newDueDateError(newDueDate: unknown, currentDueDate: string): string | undefined {
  if (typeof newDueDate !== "string" || !isValidDate(newDueDate)) {
    return "新しい期限は YYYY-MM-DD 形式で入力してください";
  }
  return newDueDate <= currentDueDate ? EXTENSION_NOT_AFTER_MESSAGE : undefined;
}

/**
 * 申請の本文（newDueDate・reason）を検証する。希望の期限は、タスクの今の期限より後の日付だけ。理由は前後の空白を除いて 1〜500 文字。
 * `newDueDate`・`reason` のほかの項目があれば誤り（#527）。
 */
export function validateExtensionInput(
  body: unknown,
  currentDueDate: string,
): ValidationResult<{ newDueDate: string; reason: string }> {
  if (!isPlainObject(body)) return { ok: false, errors: ["リクエストの形式が正しくありません"] };
  const errors: string[] = unknownFieldErrors(body, ["newDueDate", "reason"]);
  const dueDateError = newDueDateError(body.newDueDate, currentDueDate);
  if (dueDateError !== undefined) errors.push(dueDateError);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (
    typeof body.reason !== "string" ||
    reason.length < 1 ||
    reason.length > EXTENSION_REASON_MAX_LENGTH
  ) {
    errors.push(`理由は 1〜${EXTENSION_REASON_MAX_LENGTH} 文字で入力してください`);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { newDueDate: body.newDueDate as string, reason } };
}

/** タスクの延長申請を、申請の古い順に返す。 */
export function listExtensions(taskId: number, db: Db = getDb()): Extension[] {
  const rows = db.prepare(`${SELECT} WHERE task_id = ? ORDER BY id`).all(taskId) as ExtensionRow[];
  return rows.map(toExtension);
}

export function getExtension(id: number, db: Db = getDb()): Extension | undefined {
  const row = db.prepare(`${SELECT} WHERE id = ?`).get(id) as ExtensionRow | undefined;
  return row && toExtension(row);
}

/** あるはずの申請を返す（作った直後・判断を書き込んだ直後に読むとき）。無ければ例外を投げる。 */
function getExistingExtension(id: number, db: Db): Extension {
  const extension = getExtension(id, db);
  if (!extension) throw new Error(`延長の申請（ID: ${id}）が見つかりません`);
  return extension;
}

/** 延長を申請する。保留中の申請がすでにあれば "conflict"。 */
export function createExtension(
  input: { taskId: number; requester: string; newDueDate: string; reason: string },
  db: Db = getDb(),
  now: Date = new Date(),
): Extension | "conflict" {
  const pending = db
    .prepare("SELECT 1 FROM due_date_extensions WHERE task_id = ? AND status = 'pending'")
    .get(input.taskId);
  if (pending) return "conflict";
  const { lastInsertRowid } = db
    .prepare(
      "INSERT INTO due_date_extensions (task_id, requester, new_due_date, reason, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
    )
    .run(input.taskId, input.requester, input.newDueDate, input.reason, now.toISOString());
  return getExistingExtension(Number(lastInsertRowid), db);
}

export type DecideResult =
  | { result: "decided"; extension: Extension; task: Task; dueDateChanged: boolean } // dueDateChanged: 承認でタスクの期限を変えたか（却下は常に false）
  | { result: "not_found" }
  | { result: "forbidden"; reason: "own" } // 申請した本人（自分の申請は自分で判断できない）
  | { result: "forbidden"; reason: "not_coordinator" } // 取りまとめる人ではない
  | { result: "conflict" }; // すでに判断済み

/** 判断できないとき（403）の理由ごとの文言。 */
export const DECIDE_FORBIDDEN_MESSAGE: Record<"own" | "not_coordinator", string> = {
  own: "自分の申請は判断できません",
  not_coordinator: "延長の申請を判断できるのは取りまとめる人だけです",
};

/**
 * 申請を承認（approved）または却下（rejected）する。承認のときはタスクの期限も変える。判断できるのは取りまとめる人だけ。
 * 判定の順は「申請が無い（not_found）→ 申請した本人（forbidden）→ 取りまとめる人でない（forbidden）→ 判断済み（conflict）」。
 * 取りまとめる人でない人には、判断済みかどうかを知らせない（409 より先に 403）。
 * 申請の更新は保留中のときだけ行い、先にほかの人が判断していればタスクも変えずに conflict を返す。
 * 承認でも、タスクの今の期限が希望の期限以降（申請の後で後ろへ変えられた）なら、期限も最終更新日時も変えずに承認として閉じる。
 * 期限を変えるかの判定と書き込みは 1 つの UPDATE 文の条件で行い、読んでから書くまでに期限が編集されても縮めない。
 */
export function decideExtension(
  taskId: number,
  extensionId: number,
  decision: "approved" | "rejected",
  userId: string,
  db: Db = getDb(),
  now: Date = new Date(),
): DecideResult {
  const current = getExtension(extensionId, db);
  if (!current || current.taskId !== taskId) return { result: "not_found" };
  if (current.requester === userId) return { result: "forbidden", reason: "own" };
  if (!isCoordinator(userId, db)) return { result: "forbidden", reason: "not_coordinator" };
  if (current.status !== "pending") return { result: "conflict" };
  const written = writeDecision(current, decision, userId, db, now);
  if (written === "conflict") return { result: "conflict" };
  return {
    result: "decided",
    extension: getExistingExtension(extensionId, db),
    // 判断と同時にタスクが削除されたときは、タスクが無い（undefined）まま返す（今までと同じ動き。型は Task のまま）。
    task: getTask(taskId, db) as Task,
    dueDateChanged: written.dueDateChanged,
  };
}

/**
 * 判断を 1 つのトランザクションで書き込む。先にほかの人が判断していれば、何も変えずに "conflict"。
 * 承認のときは、タスクの今の期限が希望の期限より前のときだけ期限を変える。期限を変えたかを返す。
 */
function writeDecision(
  current: Extension,
  decision: "approved" | "rejected",
  userId: string,
  db: Db,
  now: Date,
): "conflict" | { dueDateChanged: boolean } {
  let dueDateChanged = false;
  db.exec("BEGIN");
  try {
    const { changes } = db
      .prepare(
        "UPDATE due_date_extensions SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
      )
      .run(decision, userId, now.toISOString(), current.id);
    if (Number(changes) === 0) {
      db.exec("ROLLBACK");
      return "conflict";
    }
    if (decision === "approved") {
      const updated = db
        .prepare(
          "UPDATE tasks SET due_date = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL AND due_date < ?",
        )
        .run(current.newDueDate, now.toISOString(), current.taskId, current.newDueDate);
      dueDateChanged = Number(updated.changes) > 0;
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  return { dueDateChanged };
}

/** 承認したが期限を変えなかったときに、承認した人へ出す説明。 */
export function dueDateUnchangedNotice(currentDueDate: string, newDueDate: string): string {
  return `タスクの期限（${currentDueDate}）がすでに希望の期限（${newDueDate}）以降のため、期限は変えずに承認しました`;
}

export type ApproveResponse = {
  extension: Extension;
  task: Task;
  dueDateChanged: boolean;
  notice?: string;
};

/** 承認の API の応答の本文。期限を変えなかったときは、その理由（notice）を付ける。 */
export function approveResponse(decided: {
  extension: Extension;
  task: Task;
  dueDateChanged: boolean;
}): ApproveResponse {
  const { extension, task, dueDateChanged } = decided;
  if (dueDateChanged) return { extension, task, dueDateChanged };
  return {
    extension,
    task,
    dueDateChanged,
    notice: dueDateUnchangedNotice(task.dueDate, extension.newDueDate),
  };
}

export type WithdrawResult =
  | { result: "withdrawn"; extension: Extension }
  | { result: "not_found" } // 申請が無い、または別のタスクの申請
  | { result: "forbidden" } // 申請した本人ではない
  | { result: "conflict" }; // すでに判断済み

/**
 * 保留中の申請を、申請した本人が取り下げる（申請は消える）。
 * 消すかどうかの判定と削除を 1 回の DELETE で行い、判定の後に承認・却下された申請を消さない。
 */
export function withdrawExtension(
  taskId: number,
  extensionId: number,
  userId: string,
  db: Db = getDb(),
): WithdrawResult {
  const deleted = db
    .prepare(
      "DELETE FROM due_date_extensions WHERE id = ? AND task_id = ? AND requester = ? AND status = 'pending' RETURNING id, task_id, requester, new_due_date, reason, status, created_at, decided_by, decided_at",
    )
    .get(extensionId, taskId, userId) as ExtensionRow | undefined;
  if (deleted) return { result: "withdrawn", extension: toExtension(deleted) };
  const current = getExtension(extensionId, db);
  if (!current || current.taskId !== taskId) return { result: "not_found" };
  if (current.requester !== userId) return { result: "forbidden" };
  return { result: "conflict" };
}
