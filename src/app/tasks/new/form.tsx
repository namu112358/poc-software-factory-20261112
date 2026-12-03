"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Select } from "@ds/components/select/select";
import { Textarea } from "@ds/components/textarea/textarea";
// タスク作成のフォーム。誤りがあれば画面の上に理由を並べ、入力した値は残す。
// ログインが切れていたら（401）、ログイン画面へは移らず、入力を残したまま、誤りの一覧にログインし直す案内を出す（#491）。
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { fieldErrorText, toFormErrorItems, type FormErrorItem } from "@/lib/form-errors";
import { isSessionExpired } from "@/lib/session-expired";
import {
  TASK_CREATE_FAILED_MESSAGE,
  buildTaskBody,
  taskDetailHref,
  taskFormErrorMessages,
} from "@/lib/task-form";
import {
  MEMO_MAX_LENGTH,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  isTaskPriority,
  isTaskStatus,
} from "@/lib/task-types";

import { SessionExpiredNotice } from "../../session-expired";

const ERROR_PREFIX = "new-task";

type Props = { users: { id: string; name: string; label?: string }[]; defaultAssignee: string };

export function TaskForm({ users, defaultAssignee }: Props) {
  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [expired, setExpired] = useState(false);
  const errorListRef = useRef<HTMLUListElement>(null);
  const [pending, setPending] = useState(false);

  // 誤りやログイン切れで断られたら、誤りの一覧にフォーカスを移す（読み上げで気づけるように）。
  useEffect(() => {
    if (errors.length > 0 || expired) errorListRef.current?.focus();
  }, [errors, expired]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const status = String(data.get("status") ?? "");
    const priority = String(data.get("priority") ?? "");
    const body = buildTaskBody({
      title: String(data.get("title") ?? ""),
      assignee: String(data.get("assignee") ?? ""),
      dueDate: String(data.get("dueDate") ?? ""),
      status: isTaskStatus(status) ? status : "todo",
      priority: isTaskPriority(priority) ? priority : "medium",
      memo: String(data.get("memo") ?? ""),
    });
    setErrors([]);
    setExpired(false);
    setPending(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (isSessionExpired(res.status)) {
        setExpired(true);
        return;
      }
      const json = await res.json().catch(() => undefined);
      if (res.ok && typeof json?.task?.id === "number") {
        window.location.href = taskDetailHref(json.task.id);
        return;
      }
      setErrors(toFormErrorItems(taskFormErrorMessages(json), { dueDate: body.dueDate }));
    } catch {
      setErrors([{ message: TASK_CREATE_FAILED_MESSAGE }]);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-label="タスク作成"
      noValidate
      className="flex max-w-120 flex-col gap-4"
    >
      {(errors.length > 0 || expired) && (
        <Alert variant="err">
          <ul data-testid="form-errors" ref={errorListRef} tabIndex={-1} className="m-0 pl-5">
            {expired && (
              <li data-testid="new-task-session-expired">
                <SessionExpiredNotice />
              </li>
            )}
            {errors.map((e) => (
              <li key={e.message}>{e.message}</li>
            ))}
          </ul>
        </Alert>
      )}
      <Input
        label="タイトル"
        name="title"
        maxLength={200}
        required
        id={`${ERROR_PREFIX}-title`}
        error={fieldErrorText(errors, "title")}
      />
      <Select label="担当者" name="assignee" defaultValue={defaultAssignee}>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.label ?? u.name}
          </option>
        ))}
      </Select>
      <Input
        label="期限"
        name="dueDate"
        type="date"
        required
        id={`${ERROR_PREFIX}-dueDate`}
        error={fieldErrorText(errors, "dueDate")}
      />
      <Select label="ステータス" name="status" defaultValue="todo">
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </Select>
      <Select
        label="優先度"
        name="priority"
        defaultValue="medium"
        id={`${ERROR_PREFIX}-priority`}
        error={fieldErrorText(errors, "priority")}
      >
        {TASK_PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABELS[p]}
          </option>
        ))}
      </Select>
      <Textarea
        label="メモ"
        name="memo"
        maxLength={MEMO_MAX_LENGTH}
        id={`${ERROR_PREFIX}-memo`}
        error={fieldErrorText(errors, "memo")}
      />
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        作成
      </Button>
    </form>
  );
}
