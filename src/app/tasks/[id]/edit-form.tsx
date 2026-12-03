"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Select } from "@ds/components/select/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";
import { Textarea } from "@ds/components/textarea/textarea";
// タスクの「編集」ボタンとフォーム。保存はフォームを開いたときの更新日時を付けて送り、
// ほかの人が先に更新していたら（409）上書きせずに知らせ、入力は残したまま、相手が変えた項目を並べる。
// 「今の値で編集し直す」を押すまでは保存できない（自分の入力のまま、確かめずに上書きしないため）。
// 編集し直すと、相手が変えた項目だけが今の値になり、ほかの項目は自分の入力が残る。
// ログインが切れていたら（401）、フォームを閉じず入力を残したまま、誤りの一覧にログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { fieldErrorText, toFormErrorItems, type FormErrorItem } from "@/lib/form-errors";
import {
  TASK_EDIT_CONFLICT_MESSAGE,
  TASK_EDIT_NO_CHANGED_FIELDS_MESSAGE,
  canSaveTaskEdit,
  conflictRows,
  newerTask,
  rebaseOnCurrent,
  recordConflict,
  saveTaskEdit,
  startTaskEdit,
  taskToEditValues,
  type TaskEditState,
  type TaskEditValues,
} from "@/lib/task-edit";
import {
  MEMO_MAX_LENGTH,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  isTaskPriority,
  isTaskStatus,
  type Task,
} from "@/lib/task-types";

import { SessionExpiredNotice } from "../../session-expired";

const ERROR_PREFIX = "edit-task";

type Props = { task: Task; users: { id: string; name: string; label?: string }[] };

export function EditTaskForm({ task, users }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<TaskEditState>(() => startTaskEdit(task));
  const [received, setReceived] = useState<Task>();
  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [expired, setExpired] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const errorListRef = useRef<HTMLUListElement>(null);
  const [pending, setPending] = useState(false);
  const values = edit.values;
  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  const rows = edit.conflict
    ? conflictRows(edit.base, taskToEditValues(edit.conflict), values, userNames)
    : [];
  const canSave = canSaveTaskEdit(edit);

  // 「編集」を押してフォームが開いたら、タイトルの欄にフォーカスを移す。
  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open]);

  // 誤りやログイン切れで断られたら、誤りの一覧にフォーカスを移す。
  useEffect(() => {
    if (errors.length > 0 || expired) errorListRef.current?.focus();
  }, [errors, expired]);

  function startEditing() {
    setEdit(startTaskEdit(newerTask(task, received)));
    setErrors([]);
    setExpired(false);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setErrors([]);
    setExpired(false);
  }

  function rebase() {
    setEdit(rebaseOnCurrent);
    setErrors([]);
    setExpired(false);
  }

  function set<K extends keyof TaskEditValues>(key: K, value: TaskEditValues[K]) {
    setEdit((e) => ({ ...e, values: { ...e.values, [key]: value } }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !canSave) return;
    setPending(true);
    setErrors([]);
    setExpired(false);
    const result = await saveTaskEdit(task.id, values, edit.expectedUpdatedAt, {
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    switch (result.status) {
      case "saved":
        setReceived(result.task);
        setOpen(false);
        router.refresh();
        return;
      case "conflict":
        setReceived(result.task);
        setEdit((e) => recordConflict(e, result.task));
        router.refresh();
        return;
      case "invalid":
        setErrors(toFormErrorItems(result.messages, { dueDate: values.dueDate }));
        return;
      case "unauthorized":
        setExpired(true);
        return;
      case "error":
        setErrors([{ message: result.message }]);
        return;
    }
  }

  if (!open) {
    return <Button onClick={startEditing}>編集</Button>;
  }

  return (
    <form
      aria-label="タスクの編集"
      onSubmit={onSubmit}
      noValidate
      className="flex max-w-120 flex-col gap-4"
    >
      {edit.conflict && (
        <Alert variant="err" data-testid="edit-conflict">
          {TASK_EDIT_CONFLICT_MESSAGE}
        </Alert>
      )}
      {(errors.length > 0 || expired) && (
        <Alert variant="err">
          <ul data-testid="edit-errors" ref={errorListRef} tabIndex={-1} className="m-0 pl-5">
            {expired && (
              <li data-testid="edit-session-expired">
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
      <Select
        label="ステータス"
        name="status"
        value={values.status}
        onChange={(e) => isTaskStatus(e.target.value) && set("status", e.target.value)}
      >
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </Select>
      <Select
        label="担当者"
        name="assignee"
        value={values.assignee}
        onChange={(e) => set("assignee", e.target.value)}
      >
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
        value={values.dueDate}
        onChange={(e) => set("dueDate", e.target.value)}
      />
      <Select
        label="優先度"
        name="priority"
        value={values.priority}
        onChange={(e) => isTaskPriority(e.target.value) && set("priority", e.target.value)}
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
        value={values.memo}
        onChange={(e) => set("memo", e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending || !canSave}>
          保存
        </Button>
        <Button onClick={close} disabled={pending}>
          やめる
        </Button>
      </div>
      {edit.conflict && (
        <section
          aria-labelledby="edit-conflict-heading"
          data-testid="edit-conflict-diff"
          className="flex flex-col gap-2"
        >
          <h3 id="edit-conflict-heading">相手が変えた項目</h3>
          {rows.length === 0 ? (
            <p>{TASK_EDIT_NO_CHANGED_FIELDS_MESSAGE}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>項目</TableHead>
                  <TableHead>編集を始めたときの値</TableHead>
                  <TableHead>今の値</TableHead>
                  <TableHead>あなたの入力</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.field} data-field={r.field}>
                    <TableHead scope="row" className="static">
                      {r.label}
                    </TableHead>
                    <TableCell className="whitespace-pre-wrap">{r.base}</TableCell>
                    <TableCell className="whitespace-pre-wrap">{r.current}</TableCell>
                    <TableCell className="whitespace-pre-wrap">{r.mine}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p>
            「今の値で編集し直す」を押すと、相手が変えた項目は今の値になり、ほかの項目はあなたの入力のまま残ります。確かめてから保存してください。
          </p>
          <Button onClick={rebase} disabled={pending} className="self-start">
            今の値で編集し直す
          </Button>
        </section>
      )}
    </form>
  );
}
