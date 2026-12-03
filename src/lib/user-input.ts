// 利用者を扱う API の本文の検証（役割の変更・アカウントの作成・仮のパスワードの出し直し）。DB は読まない。
import { isPlainObject, unknownFieldErrors } from "./body-fields.ts";
import type { ValidationResult } from "./task-types.ts";
import { countCodePoints } from "./text-length.ts";
import { isUserRole, type UserRole } from "./user-role.ts";

/** 役割の変更の本文（`{ role }`）を検証する。 */
export function validateRoleInput(body: unknown): ValidationResult<{ role: UserRole }> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      errors: [
        'リクエストの形式が正しくありません。{ "role": "coordinator" } か { "role": "member" } の JSON で送ってください',
      ],
    };
  }
  const { role } = body as Record<string, unknown>;
  const errors: string[] = unknownFieldErrors(body as Record<string, unknown>, ["role"]);
  if (!isUserRole(role))
    errors.push(
      '役割（role）は "coordinator"（取りまとめる人）か "member"（メンバー）にしてください',
    );
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { role: role as UserRole } };
}

/** ID の決まり: 英小文字・数字・`-`・`_` だけで、3〜32 文字、先頭は英小文字。大文字は小文字にそろえず断る。 */
export const USER_ID_MIN_LENGTH = 3;
export const USER_ID_MAX_LENGTH = 32;
const USER_ID_PATTERN = /^[a-z][a-z0-9_-]*$/;
/** 名前の決まり: 前後の空白を除いて 1〜50 文字（見た目の文字（コードポイント）で数える）。改行・制御文字は使えない。 */
export const USER_NAME_MAX_LENGTH = 50;
const CONTROL_CHARS = /[\p{Cc}\u2028\u2029]/u;

export type NewMemberInput = { userId: string; name: string };

/** ID の誤りの文言。正しければ undefined。 */
function userIdError(userId: unknown): string | undefined {
  if (typeof userId !== "string" || userId === "") return "ID を入力してください";
  if (userId.length < USER_ID_MIN_LENGTH || userId.length > USER_ID_MAX_LENGTH) {
    return `ID は ${USER_ID_MIN_LENGTH}〜${USER_ID_MAX_LENGTH} 文字にしてください（今は ${countCodePoints(userId)} 文字）`;
  }
  if (!USER_ID_PATTERN.test(userId)) {
    return "ID に使えない文字があります。英小文字・数字・「-」・「_」だけを使い、先頭は英小文字にしてください（大文字は小文字に直してください）";
  }
  return undefined;
}

/** 名前（前後の空白を除いた値）の誤りの文言。正しければ undefined。 */
function memberNameError(trimmed: string | undefined): string | undefined {
  if (trimmed === undefined || trimmed === "") return "名前を入力してください";
  if (CONTROL_CHARS.test(trimmed)) {
    return "名前に改行や制御文字は使えません。1 行の文字だけにしてください";
  }
  const length = countCodePoints(trimmed);
  if (length > USER_NAME_MAX_LENGTH) {
    return `名前は ${USER_NAME_MAX_LENGTH} 文字以内にしてください（今は ${length} 文字）`;
  }
  return undefined;
}

/** アカウントの作成の本文（`{ userId, name }`）を検証する。名前は前後の空白を除いた値にする。誤りは、何が悪いかとどう直すかの文言。 */
export function validateNewMemberInput(body: unknown): ValidationResult<NewMemberInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      errors: [
        'リクエストの形式が正しくありません。{ "userId": ..., "name": ... } の JSON で送ってください',
      ],
    };
  }
  const { userId, name } = body;
  const trimmed = typeof name === "string" ? name.trim() : undefined;
  const errors: string[] = unknownFieldErrors(body, ["userId", "name"]);
  for (const error of [userIdError(userId), memberNameError(trimmed)]) {
    if (error !== undefined) errors.push(error);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { userId: userId as string, name: trimmed as string } };
}

/** 出し直しの本文を検証する。本文は受け付けない（無い・`{}` だけを通し、項目があれば 400。#527 の決まり）。 */
export function validateReissueInput(body: unknown): ValidationResult<null> {
  if (body === undefined) return { ok: true, value: null };
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: ["本文は送らないでください（送るなら空の {} にしてください）"] };
  }
  const errors = Object.keys(body).map(
    (key) => `${key} は受け付けない項目です（この操作は本文の項目を受け付けません）`,
  );
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: null };
}
