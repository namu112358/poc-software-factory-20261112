"use client";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Textarea } from "@ds/components/textarea/textarea";
// タスク作成のフォーム。誤りがあれば画面の上に理由を並べ、入力した値は残す。
// ログインが切れていたら（401）、ログイン画面へは移らず、入力を残したまま、誤りの一覧にログインし直す案内を出す（#491）。
import { useState, type SubmitEvent } from "react";

import { fieldErrorText, toFormErrorItems, type FormErrorItem } from "@/lib/form-errors";
import { formText } from "@/lib/form-text";
import { isSessionExpired } from "@/lib/session-expired";
import {
  TASK_CREATE_FAILED_MESSAGE,
  buildTaskBody,
  taskDetailHref,
  taskFormErrorMessages,
} from "@/lib/task-form";
import { MEMO_MAX_LENGTH, isTaskPriority, isTaskStatus } from "@/lib/task-types";

import { AssigneeSelect, PrioritySelect, StatusSelect, type UserOption } from "../task-fields";
import { TaskFormErrors, useTaskFormErrors } from "../task-form-errors";

const ERROR_PREFIX = "new-task";

type Props = { users: UserOption[]; defaultAssignee: string };

type CreateResult =
  | { status: "created"; id: number }
  | { status: "expired" }
  | { status: "invalid"; messages: string[] };

/** フォームの入力から、API に送る本文を作る。選択肢に無いステータス・優先度は、既定の値にする。 */
function readTaskBody(form: HTMLFormElement): Record<string, string> {
  const data = new FormData(form);
  const status = formText(data, "status");
  const priority = formText(data, "priority");
  return buildTaskBody({
    title: formText(data, "title"),
    assignee: formText(data, "assignee"),
    dueDate: formText(data, "dueDate"),
    status: isTaskStatus(status) ? status : "todo",
    priority: isTaskPriority(priority) ? priority : "medium",
    memo: formText(data, "memo"),
  });
}

/** 応答の本文から、作成したタスクの番号を読む。読めなければ undefined。 */
function createdTaskId(json: unknown): number | undefined {
  const id = (json as { task?: { id?: unknown } } | undefined)?.task?.id;
  return typeof id === "number" ? id : undefined;
}

/** タスクを作る API を呼び、結果を「作成できた・ログイン切れ・断られた」に分ける。通信の失敗は例外のまま返す。 */
async function requestCreateTask(body: Record<string, string>): Promise<CreateResult> {
  const res = await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (isSessionExpired(res.status)) return { status: "expired" };
  const json: unknown = await res.json().catch(() => undefined);
  const id = res.ok ? createdTaskId(json) : undefined;
  if (id !== undefined) return { status: "created", id };
  return { status: "invalid", messages: taskFormErrorMessages(json) };
}

/** タスクを作り、できたら詳細の画面へ移る。断られたら、出す誤りを返す（ログイン切れは "expired"）。 */
async function createTask(body: Record<string, string>): Promise<FormErrorItem[] | "expired"> {
  try {
    const result = await requestCreateTask(body);
    if (result.status === "expired") return "expired";
    if (result.status === "invalid") {
      return toFormErrorItems(result.messages, { dueDate: body.dueDate });
    }
    window.location.href = taskDetailHref(result.id);
    return [];
  } catch {
    return [{ message: TASK_CREATE_FAILED_MESSAGE }];
  }
}

export function TaskForm({ users, defaultAssignee }: Props) {
  const failure = useTaskFormErrors();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = readTaskBody(event.currentTarget);
    failure.clear();
    setPending(true);
    const outcome = await createTask(body);
    if (outcome === "expired") failure.showExpired();
    else failure.showErrors(outcome);
    setPending(false);
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-label="タスク作成"
      noValidate
      className="flex max-w-120 flex-col gap-4"
    >
      <TaskFormErrors
        state={failure}
        listTestId="form-errors"
        expiredTestId="new-task-session-expired"
      />
      <TaskFields users={users} defaultAssignee={defaultAssignee} errors={failure.errors} />
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        作成
      </Button>
    </form>
  );
}

/** 入力の欄。欄ごとの誤りは、その欄の下にも出す。 */
function TaskFields({ users, defaultAssignee, errors }: Props & { errors: FormErrorItem[] }) {
  return (
    <>
      <Input
        label="タイトル"
        name="title"
        maxLength={200}
        required
        id={`${ERROR_PREFIX}-title`}
        error={fieldErrorText(errors, "title")}
      />
      <AssigneeSelect users={users} defaultValue={defaultAssignee} />
      <Input
        label="期限"
        name="dueDate"
        type="date"
        required
        id={`${ERROR_PREFIX}-dueDate`}
        error={fieldErrorText(errors, "dueDate")}
      />
      <StatusSelect defaultValue="todo" />
      <PrioritySelect
        defaultValue="medium"
        id={`${ERROR_PREFIX}-priority`}
        error={fieldErrorText(errors, "priority")}
      />
      <Textarea
        label="メモ"
        name="memo"
        maxLength={MEMO_MAX_LENGTH}
        id={`${ERROR_PREFIX}-memo`}
        error={fieldErrorText(errors, "memo")}
      />
    </>
  );
}
