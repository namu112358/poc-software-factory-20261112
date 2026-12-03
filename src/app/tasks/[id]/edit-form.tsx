"use client";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Textarea } from "@ds/components/textarea/textarea";
// タスクの「編集」ボタンとフォーム。保存はフォームを開いたときの更新日時を付けて送り、
// ほかの人が先に更新していたら（409）上書きせずに知らせ、入力は残したまま、相手が変えた項目を並べる。
// 「今の値で編集し直す」を押すまでは保存できない（自分の入力のまま、確かめずに上書きしないため）。
// 編集し直すと、相手が変えた項目だけが今の値になり、ほかの項目は自分の入力が残る。
// ログインが切れていたら（401）、フォームを閉じず入力を残したまま、誤りの一覧にログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from "react";

import { fieldErrorText, toFormErrorItems, type FormErrorItem } from "@/lib/form-errors";
import {
  canSaveTaskEdit,
  newerTask,
  rebaseOnCurrent,
  recordConflict,
  saveTaskEdit,
  startTaskEdit,
  type SaveTaskEditResult,
  type TaskEditState,
  type TaskEditValues,
} from "@/lib/task-edit";
import { MEMO_MAX_LENGTH, isTaskPriority, isTaskStatus, type Task } from "@/lib/task-types";

import { AssigneeSelect, PrioritySelect, StatusSelect, type UserOption } from "../task-fields";
import { TaskFormErrors, useTaskFormErrors, type TaskFormErrorsState } from "../task-form-errors";
import { EditConflictDiff, EditConflictNotice } from "./edit-conflict-diff";

const ERROR_PREFIX = "edit-task";

type Props = { task: Task; users: UserOption[] };

type SetValue = <K extends keyof TaskEditValues>(key: K, value: TaskEditValues[K]) => void;

/** 編集の中身（フォームの開閉・入力・相手の更新）を持つ。 */
function useEditSession(task: Task) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<TaskEditState>(() => startTaskEdit(task));
  const [received, setReceived] = useState<Task>();
  const set: SetValue = (key, value) =>
    setEdit((e) => ({ ...e, values: { ...e.values, [key]: value } }));

  return {
    open,
    edit,
    set,
    /** 編集を始める。前の保存で受け取ったタスクのほうが新しければ、そちらから始める。 */
    start: () => {
      setEdit(startTaskEdit(newerTask(task, received)));
      setOpen(true);
    },
    close: () => setOpen(false),
    /** 「今の値で編集し直す」。 */
    rebase: () => setEdit(rebaseOnCurrent),
    /** 保存できた。フォームを閉じる。 */
    saved: (saved: Task) => {
      setReceived(saved);
      setOpen(false);
    },
    /** ほかの人が先に更新していた。相手の今の値を覚える。 */
    conflicted: (current: Task) => {
      setReceived(current);
      setEdit((e) => recordConflict(e, current));
    },
  };
}

type EditSession = ReturnType<typeof useEditSession>;

type OpenProps = { taskId: number; session: EditSession; users: UserOption[] };

/** 保存を送り、結果を編集の中身と誤りの一覧に反映する。 */
function useTaskEditSave(taskId: number, session: EditSession, failure: TaskFormErrorsState) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const { edit } = session;

  function showFailure(result: Exclude<SaveTaskEditResult, { task: Task }>) {
    if (result.status === "unauthorized") failure.showExpired();
    else if (result.status === "error") failure.showErrors([{ message: result.message }]);
    else failure.showErrors(toFormErrorItems(result.messages, { dueDate: edit.values.dueDate }));
  }

  async function save() {
    if (pending || !canSaveTaskEdit(edit)) return;
    setPending(true);
    failure.clear();
    const result = await saveTaskEdit(taskId, edit.values, edit.expectedUpdatedAt, {
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    if (result.status !== "saved" && result.status !== "conflict") {
      showFailure(result);
      return;
    }
    if (result.status === "saved") session.saved(result.task);
    else session.conflicted(result.task);
    router.refresh();
  }

  return { pending, save };
}

/** 「編集」ボタン。押すとフォームに替わる。 */
export function EditTaskForm({ task, users }: Props) {
  const session = useEditSession(task);
  if (!session.open) {
    return <Button onClick={session.start}>編集</Button>;
  }
  return <OpenEditForm taskId={task.id} session={session} users={users} />;
}

/** 開いた編集のフォーム。開いたら、タイトルの欄にフォーカスを移す。誤りの一覧は、閉じると消える。 */
function OpenEditForm({ taskId, session, users }: OpenProps) {
  const failure = useTaskFormErrors();
  const { pending, save } = useTaskEditSave(taskId, session, failure);
  const titleRef = useRef<HTMLInputElement>(null);
  const { edit } = session;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void save();
  }

  function rebase() {
    session.rebase();
    failure.clear();
  }

  return (
    <form
      aria-label="タスクの編集"
      onSubmit={onSubmit}
      noValidate
      className="flex max-w-120 flex-col gap-4"
    >
      <EditConflictNotice edit={edit} />
      <TaskFormErrors
        state={failure}
        listTestId="edit-errors"
        expiredTestId="edit-session-expired"
      />
      <EditFields
        values={edit.values}
        set={session.set}
        users={users}
        errors={failure.errors}
        titleRef={titleRef}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending || !canSaveTaskEdit(edit)}>
          保存
        </Button>
        <Button onClick={session.close} disabled={pending}>
          やめる
        </Button>
      </div>
      <EditConflictDiff edit={edit} users={users} pending={pending} onRebase={rebase} />
    </form>
  );
}

type FieldsProps = {
  values: TaskEditValues;
  set: SetValue;
  users: UserOption[];
  errors: FormErrorItem[];
  titleRef: RefObject<HTMLInputElement | null>;
};

/** 入力の欄。値は編集の中身が持つ。選択肢に無いステータス・優先度は受け取らない。 */
function EditFields({ values, set, users, errors, titleRef }: FieldsProps) {
  return (
    <>
      <Input
        ref={titleRef}
        label="タイトル"
        name="title"
        maxLength={200}
        required
        id={`${ERROR_PREFIX}-title`}
        error={fieldErrorText(errors, "title")}
        value={values.title}
        onChange={(e) => set("title", e.target.value)}
      />
      <StatusSelect
        value={values.status}
        onChange={(e) => isTaskStatus(e.target.value) && set("status", e.target.value)}
      />
      <AssigneeSelect
        users={users}
        value={values.assignee}
        onChange={(e) => set("assignee", e.target.value)}
      />
      <Input
        label="期限"
        name="dueDate"
        type="date"
        required
        id={`${ERROR_PREFIX}-dueDate`}
        error={fieldErrorText(errors, "dueDate")}
        value={values.dueDate}
        onChange={(e) => set("dueDate", e.target.value)}
      />
      <PrioritySelect
        value={values.priority}
        onChange={(e) => isTaskPriority(e.target.value) && set("priority", e.target.value)}
      />
      <Textarea
        label="メモ"
        name="memo"
        maxLength={MEMO_MAX_LENGTH}
        value={values.memo}
        onChange={(e) => set("memo", e.target.value)}
      />
    </>
  );
}
