// PATCH /api/tasks/:id/comments/:commentId — コメントの本文を編集する / DELETE — コメントを削除する。どちらも投稿者本人のみ。ログインが必要。
import { NextResponse } from "next/server";

import { jsonError, readJson, requireApiUser } from "@/lib/api";
import { deleteComment, getComment, updateComment, validateCommentInput } from "@/lib/comments";
import { getTask } from "@/lib/task-read";
import { parseTaskId } from "@/lib/task-validation";

type Context = { params: Promise<{ id: string; commentId: string }> };

/**
 * 編集するコメントを、タスクとコメントの番号から探す。
 * タスクやコメントが無いとき・投稿者本人でないときは、その応答を返す。
 */
function findOwnComment(rawId: string, rawCommentId: string, userId: string) {
  const id = parseTaskId(rawId);
  if (id === undefined || !getTask(id)) return jsonError(404, "タスクが見つかりません");
  const commentId = parseTaskId(rawCommentId);
  if (commentId === undefined) return jsonError(404, "コメントが見つかりません");
  const current = getComment(commentId);
  if (!current || current.taskId !== id) return jsonError(404, "コメントが見つかりません");
  if (current.author !== userId) return jsonError(403, "他の人のコメントは編集できません");
  return { id, commentId };
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const { id: rawId, commentId: rawCommentId } = await params;
  // 本文の誤りより先に、対象の有無と権限を返す（他人のコメントには、本文に関係なく 403）。
  const target = findOwnComment(rawId, rawCommentId, user.id);
  if (target instanceof NextResponse) return target;
  const input = validateCommentInput(await readJson(request));
  if (!input.ok) return jsonError(400, "入力内容に誤りがあります", input.errors);
  const result = updateComment(target.id, target.commentId, user.id, input.value.body);
  if (result.status === "not_found") return jsonError(404, "コメントが見つかりません");
  if (result.status === "forbidden") return jsonError(403, "他の人のコメントは編集できません");
  return NextResponse.json({ comment: result.comment });
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const { id: rawId, commentId: rawCommentId } = await params;
  const id = parseTaskId(rawId);
  if (id === undefined || !getTask(id)) return jsonError(404, "タスクが見つかりません");
  const commentId = parseTaskId(rawCommentId);
  if (commentId === undefined) return jsonError(404, "コメントが見つかりません");
  const result = deleteComment(id, commentId, user.id);
  if (result === "not_found") return jsonError(404, "コメントが見つかりません");
  if (result === "forbidden") return jsonError(403, "他の人のコメントは削除できません");
  return new NextResponse(null, { status: 204 });
}
