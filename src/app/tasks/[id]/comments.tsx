"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Textarea } from "@ds/components/textarea/textarea";
// コメントの投稿フォーム・編集・削除・元に戻すボタン。操作のあと、サーバー側の一覧を読み直す。
// 投稿・編集でログインが切れていたら（401）、本文を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";

import { confirmAndDeleteComment, requestRestoreComment } from "@/lib/comment-delete";

import { SessionExpiredNotice } from "../../session-expired";
import { sendJson, useSubmitState } from "./use-form-submit";

/** コメントを書けなかったときに出す、ログインし直す案内。 */
function ExpiredAlert({ testId }: { testId: string }) {
  return (
    <Alert variant="err" data-testid={testId}>
      <SessionExpiredNotice />
    </Alert>
  );
}

export function CommentForm({ taskId }: { taskId: number }) {
  const router = useRouter();
  const { error, expired, pending, begin, finish } = useSubmitState();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form).get("body");
    begin();
    const failure = await sendJson(
      `/api/tasks/${taskId}/comments`,
      "POST",
      { body },
      "コメントを投稿できませんでした。",
    );
    if (!finish(failure)) return;
    form.reset();
    router.refresh();
  }

  return (
    <form aria-label="コメント" onSubmit={onSubmit} className="mt-4 flex max-w-120 flex-col gap-2">
      <Textarea name="body" rows={3} label="コメントの本文" />
      {error && <Alert variant="err">{error}</Alert>}
      {expired && <ExpiredAlert testId="comment-session-expired" />}
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        投稿する
      </Button>
    </form>
  );
}

export function DeleteCommentButton({
  taskId,
  commentId,
  body,
}: {
  taskId: number;
  commentId: number;
  body: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();

  async function onClick() {
    setError(undefined);
    const result = await confirmAndDeleteComment(taskId, commentId, body, {
      confirm: (message) => window.confirm(message),
      fetch: (url, init) => fetch(url, init),
    });
    if (result.status === "error") setError(result.message);
    else if (result.status === "deleted") router.refresh();
  }

  return (
    <>
      <Button size="sm" variant="quiet" onClick={onClick}>
        削除
      </Button>
      {error && (
        <span role="alert" className="text-err">
          {" "}
          {error}
        </span>
      )}
    </>
  );
}

type EditCommentProps = { taskId: number; commentId: number; body: string };

/** コメントの「編集」ボタン。押すとフォームに替わる。 */
export function EditCommentForm(props: EditCommentProps) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button size="sm" variant="quiet" onClick={() => setOpen(true)}>
        編集
      </Button>
    );
  }
  return <OpenEditCommentForm {...props} onClose={() => setOpen(false)} />;
}

/** 開いたコメントの編集のフォーム。誤りの文は、閉じると消える。 */
function OpenEditCommentForm({
  taskId,
  commentId,
  body,
  onClose,
}: EditCommentProps & { onClose: () => void }) {
  const router = useRouter();
  const { error, expired, pending, begin, finish } = useSubmitState();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("body");
    begin();
    const failure = await sendJson(
      `/api/tasks/${taskId}/comments/${commentId}`,
      "PATCH",
      { body: text },
      "コメントを編集できませんでした。",
    );
    if (!finish(failure)) return;
    onClose();
    router.refresh();
  }

  return (
    <form
      aria-label="コメントの編集"
      onSubmit={onSubmit}
      className="my-2 flex max-w-120 flex-col gap-2"
    >
      <Textarea name="body" rows={3} label="編集する本文" defaultValue={body} />
      {error && <Alert variant="err">{error}</Alert>}
      {expired && <ExpiredAlert testId="comment-edit-session-expired" />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          保存する
        </Button>
        <Button size="sm" onClick={onClose}>
          やめる
        </Button>
      </div>
    </form>
  );
}

export function RestoreCommentButton({ taskId, commentId }: { taskId: number; commentId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    setError(undefined);
    const result = await requestRestoreComment(taskId, commentId, (url, init) => fetch(url, init));
    setPending(false);
    if (result.status === "error") setError(result.message);
    else router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={onClick} disabled={pending}>
        元に戻す
      </Button>
      {error && (
        <span role="alert" className="text-err">
          {" "}
          {error}
        </span>
      )}
    </>
  );
}
