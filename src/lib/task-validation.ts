import { checkBodyFields, isPlainObject, unknownFieldErrors } from "./body-fields.ts";
import { getDb, type Db } from "./db/index.ts";
import {
  isTaskPriority,
  isTaskStatus,
  TASK_SORTS,
  UNASSIGNED,
  type TaskInput,
  type TaskSort,
  type ValidationResult,
  MEMO_MAX_LENGTH,
} from "./task-types.ts";
import { countCodePoints } from "./text-length.ts";
import { getUser, isAssignableUser } from "./users.ts";
import { isValidDate } from "./valid-date.ts";

/** URL のクエリの並び順を検証する。不正な値は「作成順」として扱う。 */
export function parseSort(value: unknown): TaskSort {
  return typeof value === "string" && (TASK_SORTS as readonly string[]).includes(value)
    ? (value as TaskSort)
    : "created";
}

/**
 * クエリの担当者 ID を検証する。`none`（担当者なし）かアプリの利用者でなければ undefined（指定なし）。
 * 今は担当のタスクが無い利用者も有効な条件として返す（絞り込むと 0 件になる。全件に戻さない）。
 */
export function parseAssignee(value: unknown, db: Db = getDb()): string | undefined {
  if (typeof value !== "string") return undefined;
  if (value === UNASSIGNED) return UNASSIGNED;
  return getUser(value, db) ? value : undefined;
}

/**
 * URL のクエリの担当者 ID（`?assignee=sato&assignee=suzuki` のように複数）を検証する。文字列 1 つも配列も受け取る。
 * 不正な値・利用者でない値・重複は、その分だけ無視する。`none`（担当者なし）は他と組み合わせられる。
 */
export function parseAssignees(value: unknown, db: Db = getDb()): string[] {
  const values = Array.isArray(value) ? value : [value];
  const ids: string[] = [];
  for (const v of values) {
    const id = parseAssignee(v, db);
    if (id !== undefined && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** URL のクエリのタグ名を検証する。前後の空白を取り除き、空なら undefined（指定なし）。 */
export function parseTagFilter(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** 絞り込みで選べるタグの最大数。6 つ目以降は無視する。 */
export const TAG_FILTER_MAX = 5;

/** タグ名の最大の長さ（タグの入力欄と同じ）。これより長い値は不正として無視する。 */
const TAG_FILTER_NAME_MAX = 40;

/**
 * URL のクエリのタグ名（`?tag=a&tag=b` のように複数）を検証する。文字列 1 つも配列も受け取る。
 * 前後の空白を取り除き、空・長すぎる値・重複を無視し、先頭の 5 つまでにしたうえで、今は使われていないタグを外す。
 */
export function parseTagFilters(value: unknown, db: Db = getDb()): string[] {
  const values = Array.isArray(value) ? value : [value];
  const names: string[] = [];
  for (const v of values) {
    const name = parseTagFilter(v);
    if (name === undefined || countCodePoints(name) > TAG_FILTER_NAME_MAX || names.includes(name))
      continue;
    names.push(name);
    if (names.length === TAG_FILTER_MAX) break;
  }
  return names.filter(
    (name) => db.prepare("SELECT 1 FROM task_tags WHERE name = ? LIMIT 1").get(name) !== undefined,
  );
}

/** URL のクエリのキーワードを検証する。前後の空白を取り除き、空なら undefined（指定なし）。 */
export function parseKeyword(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** URL のパス・クエリの ID を検証する。正の整数でなければ undefined。 */
export function parseTaskId(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,9}$/.test(value)) return undefined;
  return Number(value);
}

/** ログインを停止した利用者を担当者にしようとしたときの文言。 */
export const SUSPENDED_ASSIGNEE_ERROR = "ログインを停止しているメンバーは担当者にできません";

/** 作成（POST /api/tasks）の本文で受け付ける項目。 */
export const TASK_INPUT_FIELDS = [
  "title",
  "status",
  "assignee",
  "dueDate",
  "priority",
  "estimateMinutes",
  "memo",
  "archived",
] as const;

/** 更新（PATCH /api/tasks/:id）の本文で受け付ける項目。作成の項目に、編集を始めたときの更新日時を加える。 */
export const TASK_UPDATE_FIELDS = [...TASK_INPUT_FIELDS, "expectedUpdatedAt"] as const;

/** 検証の途中の、通った値と誤りの文言。 */
type TaskDraft = { value: Partial<TaskInput>; errors: string[] };

/** 項目の検証で使う、本文のほかの情報。 */
type TaskFieldContext = { currentAssignee?: string; db: Db };

type TaskFieldReader = (
  b: Record<string, unknown>,
  draft: TaskDraft,
  context: TaskFieldContext,
) => void;

function readTitle(b: Record<string, unknown>, draft: TaskDraft): void {
  if (typeof b.title !== "string" || b.title.trim() === "" || b.title.length > 200) {
    draft.errors.push("タイトルは 1〜200 文字で入力してください");
  } else draft.value.title = b.title.trim();
}

function readStatus(b: Record<string, unknown>, draft: TaskDraft): void {
  if (!isTaskStatus(b.status)) draft.errors.push("ステータスが正しくありません");
  else draft.value.status = b.status;
}

/** 担当者は、いる利用者で、ログインを停止していないこと。今の担当者をそのまま送ったときは、停止していても通す。 */
function readAssignee(
  b: Record<string, unknown>,
  draft: TaskDraft,
  { currentAssignee, db }: TaskFieldContext,
): void {
  const { assignee } = b;
  const exists =
    typeof assignee === "string" &&
    db.prepare("SELECT 1 FROM users WHERE id = ?").get(assignee) !== undefined;
  if (!exists) draft.errors.push("担当者が存在しません");
  else if (assignee !== currentAssignee && !isAssignableUser(assignee, db))
    draft.errors.push(SUSPENDED_ASSIGNEE_ERROR);
  else draft.value.assignee = assignee;
}

function readDueDate(b: Record<string, unknown>, draft: TaskDraft): void {
  if (typeof b.dueDate !== "string" || !isValidDate(b.dueDate)) {
    draft.errors.push("期限は YYYY-MM-DD 形式で入力してください");
  } else draft.value.dueDate = b.dueDate;
}

function readPriority(b: Record<string, unknown>, draft: TaskDraft): void {
  if (!isTaskPriority(b.priority))
    draft.errors.push("優先度は high・medium・low のいずれかにしてください");
  else draft.value.priority = b.priority;
}

function readEstimateMinutes(b: Record<string, unknown>, draft: TaskDraft): void {
  const m = b.estimateMinutes;
  if (m === null) draft.value.estimateMinutes = null;
  else if (typeof m !== "number" || !Number.isInteger(m) || m < 1 || m > 10000) {
    draft.errors.push("見積もり時間は 1〜10000 の整数（分）で入力してください");
  } else draft.value.estimateMinutes = m;
}

function readMemo(b: Record<string, unknown>, draft: TaskDraft): void {
  if (typeof b.memo !== "string" || b.memo.length > MEMO_MAX_LENGTH) {
    draft.errors.push(`メモは ${MEMO_MAX_LENGTH} 文字以内の文字列で入力してください`);
  } else draft.value.memo = b.memo;
}

function readArchived(b: Record<string, unknown>, draft: TaskDraft): void {
  if (typeof b.archived !== "boolean")
    draft.errors.push("archived は true か false で指定してください");
  else draft.value.archived = b.archived;
}

/**
 * 項目ごとの検証。並びは、誤りの文言を返す順。
 * required の項目は、作成のときは本文に無くても検証する（無ければ誤りになる）。ほかの項目は、送られたときだけ検証する。
 */
const TASK_FIELD_READERS: readonly { key: string; required: boolean; read: TaskFieldReader }[] = [
  { key: "title", required: true, read: readTitle },
  { key: "status", required: true, read: readStatus },
  { key: "assignee", required: true, read: readAssignee },
  { key: "dueDate", required: true, read: readDueDate },
  { key: "priority", required: false, read: readPriority },
  { key: "estimateMinutes", required: false, read: readEstimateMinutes },
  { key: "memo", required: false, read: readMemo },
  { key: "archived", required: false, read: readArchived },
];

/**
 * API に送られたタスクの内容を検証する。partial = true（更新）のときは、送られた項目だけを検証する。
 * 受け付ける項目（作成は TASK_INPUT_FIELDS、更新は TASK_UPDATE_FIELDS）のほかの項目があれば誤りにする（#527）。
 * 担当者が存在するかは DB で確認する。ログインを停止した利用者は担当者にできない（#522）。
 * ただし更新で、今の担当者（currentAssignee）をそのまま送ったときは、その人が停止していても通す（担当を変えずにほかの項目を直せるように）。
 */
export function validateTaskInput(
  body: unknown,
  options: { partial?: boolean; currentAssignee?: string } = {},
  db: Db = getDb(),
): ValidationResult<Partial<TaskInput>> {
  if (!isPlainObject(body)) return { ok: false, errors: ["リクエストの形式が正しくありません"] };
  const partial = options.partial === true;
  const draft: TaskDraft = {
    value: {},
    errors: unknownFieldErrors(body, partial ? TASK_UPDATE_FIELDS : TASK_INPUT_FIELDS),
  };
  const context: TaskFieldContext = { currentAssignee: options.currentAssignee, db };
  for (const { key, required, read } of TASK_FIELD_READERS) {
    if (key in body || (required && !partial)) read(body, draft, context);
  }
  return draft.errors.length > 0
    ? { ok: false, errors: draft.errors }
    : { ok: true, value: draft.value };
}

const DATE_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-](\d{2}):(\d{2}))$/;

/** 暦にある日付か（2 月 30 日のような、Date が繰り上げる値は誤り）。 */
function isCalendarDate(y: number, mo: number, d: number): boolean {
  const day = new Date(Date.UTC(y, mo - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === mo - 1 && day.getUTCDate() === d;
}

/** 時・分・秒が、時計にある範囲か（24 時・60 分・60 秒は誤り）。 */
function isClockTime(hh: number, mi: number, ss: number): boolean {
  return hh < 24 && mi < 60 && ss < 60;
}

/** タイムゾーン付きの ISO 8601 の日時として正しいか（2 月 30 日・24 時のような、Date.parse が繰り上げる値も誤りにする）。 */
function isDateTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = DATE_TIME_RE.exec(value);
  if (!m) return false;
  const [y, mo, d, hh, mi, ss, tzh, tzm] = m.slice(1).map((x) => Number(x ?? 0));
  return (
    isCalendarDate(y, mo, d) &&
    isClockTime(hh, mi, ss) &&
    tzh < 24 &&
    tzm < 60 &&
    !Number.isNaN(Date.parse(value))
  );
}

/**
 * 更新の本文の `expectedUpdatedAt`（編集を始めたときのタスクの更新日時）を検証する。
 * 無ければ undefined（確認せずに上書きする）。あれば、タイムゾーン付きの ISO 8601 の日時だけを受け付け、
 * サーバーの更新日時と比べられるように UTC の `toISOString()` の形にそろえて返す。
 */
export function parseExpectedUpdatedAt(body: unknown): ValidationResult<string | undefined> {
  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("expectedUpdatedAt" in body)
  ) {
    return { ok: true, value: undefined };
  }
  const v = (body as Record<string, unknown>).expectedUpdatedAt;
  if (!isDateTime(v)) {
    return {
      ok: false,
      errors: [
        "expectedUpdatedAt は日時（ISO 8601、例: 2026-11-12T09:00:00.000Z）で指定してください",
      ],
    };
  }
  return { ok: true, value: new Date(Date.parse(v)).toISOString() };
}

/** まとめて完了にできるタスクの最大件数。 */
export const BULK_COMPLETE_MAX = 100;

/**
 * まとめて完了にする API の本文を検証する。`ids` は 1〜100 件の正の整数の配列。
 * 重複した ID は 1 件にまとめ、送られた順（初出順）で返す。`ids` のほかの項目があれば誤り（#527）。
 */
export function validateBulkCompleteInput(body: unknown): ValidationResult<number[]> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: ["リクエストの形式が正しくありません"] };
  }
  return checkBodyFields(body as Record<string, unknown>, ["ids"], (b) =>
    parseBulkCompleteIds(b.ids),
  );
}

function parseBulkCompleteIds(ids: unknown): ValidationResult<number[]> {
  if (ids === undefined) return { ok: false, errors: ["ids を指定してください"] };
  if (!Array.isArray(ids))
    return { ok: false, errors: ["ids はタスクの ID の配列で指定してください"] };
  if (ids.length === 0) return { ok: false, errors: ["ids に 1 件以上の ID を指定してください"] };
  if (!ids.every((id) => typeof id === "number" && Number.isSafeInteger(id) && id > 0)) {
    return { ok: false, errors: ["ids には正の整数だけを指定してください"] };
  }
  const unique = [...new Set(ids as number[])];
  if (unique.length > BULK_COMPLETE_MAX) {
    return { ok: false, errors: [`ids は ${BULK_COMPLETE_MAX} 件以内で指定してください`] };
  }
  return { ok: true, value: unique };
}
