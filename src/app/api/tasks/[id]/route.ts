// GET /api/tasks/:id — タスクを 1 件取得 / PATCH /api/tasks/:id — 送った項目だけを更新する / DELETE /api/tasks/:id — タスクを消す（担当者だけ）。ログインが必要。
// PATCH でログインを停止した利用者へ担当者を変えようとしたときは 400 を返す（#522）。
// PATCH で担当者が変わったときは、ログイン中の利用者を変更した人として履歴に残す（GET の応答には履歴を含めない）。
// PATCH の本文に expectedUpdatedAt（編集を始めたときの更新日時）があれば、ほかの人が先に更新していたときは変えずに 409 を返す。
import { NextResponse } from "next/server";

import { jsonError, readJson, requireApiUser } from "@/lib/api";
import { getTask } from "@/lib/task-read";
import { deleteTask, updateTask, updateTaskIfUnchanged } from "@/lib/task-store";
import type { TaskInput, ValidationResult } from "@/lib/task-types";
import { parseExpectedUpdatedAt, parseTaskId, validateTaskInput } from "@/lib/task-validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = parseTaskId((await params).id);
  const task = id === undefined ? undefined : getTask(id);
  return task ? NextResponse.json({ task }) : jsonError(404, "タスクが見つかりません");
}

type PatchInput = { changes: Partial<TaskInput>; expectedUpdatedAt: string | undefined };

/** PATCH の本文から、変える項目と expectedUpdatedAt を取り出す。誤りは両方の分をまとめて返す */
function validatePatchBody(body: unknown, currentAssignee: string): ValidationResult<PatchInput> {
  // 今の担当者をそのまま送ったときは、その人がログインを停止していても通す（担当を変えずにほかの項目を直せるように。#522）
  const result = validateTaskInput(body, { partial: true, currentAssignee });
  const expected = parseExpectedUpdatedAt(body);
  if (result.ok && expected.ok) {
    return { ok: true, value: { changes: result.value, expectedUpdatedAt: expected.value } };
  }
  const errors = [...(result.ok ? [] : result.errors), ...(expected.ok ? [] : expected.errors)];
  return { ok: false, errors };
}

/** ほかの人が先に更新していないときだけ更新し、結果を応答にする（先に更新されていたら 409） */
function updateUnlessChanged(
  id: number,
  changes: Partial<TaskInput>,
  expectedUpdatedAt: string,
  userId: string,
) {
  const updated = updateTaskIfUnchanged(id, changes, expectedUpdatedAt, undefined, userId);
  if (updated.ok) return NextResponse.json({ task: updated.task });
  if (updated.reason === "not_found") return jsonError(404, "タスクが見つかりません");
  return NextResponse.json(
    {
      error:
        "ほかの人が先にこのタスクを更新しました。最新の内容を確かめてから、もう一度保存してください",
      task: updated.task,
    },
    { status: 409 },
  );
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = parseTaskId((await params).id);
  const current = id === undefined ? undefined : getTask(id);
  if (id === undefined || !current) return jsonError(404, "タスクが見つかりません");
  const input = validatePatchBody(await readJson(request), current.assignee);
  if (!input.ok) return jsonError(400, "入力内容に誤りがあります", input.errors);
  const { changes, expectedUpdatedAt } = input.value;
  if (expectedUpdatedAt === undefined)
    return NextResponse.json({ task: updateTask(id, changes, undefined, user.id) });
  return updateUnlessChanged(id, changes, expectedUpdatedAt, user.id);
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = parseTaskId((await params).id);
  const result = id === undefined ? "not_found" : deleteTask(id, user.id);
  if (result === "not_found") return jsonError(404, "タスクが見つかりません");
  if (result === "forbidden") return jsonError(403, "このタスクを削除できるのは担当者だけです");
  return NextResponse.json({ ok: true });
}
