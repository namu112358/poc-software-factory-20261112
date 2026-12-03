"use client";
// タスクの編集で、ほかの人が先に更新していたときに出す「相手が変えた項目」の表。
// 編集を始めたときの値・今の値・自分の入力を並べ、「今の値で編集し直す」ボタンを出す。
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";
import { useMemo } from "react";

import {
  TASK_EDIT_CONFLICT_MESSAGE,
  TASK_EDIT_NO_CHANGED_FIELDS_MESSAGE,
  conflictRows,
  taskToEditValues,
  type ConflictRow,
  type TaskEditState,
} from "@/lib/task-edit";

import type { UserOption } from "../task-fields";

type Props = {
  edit: TaskEditState;
  users: UserOption[];
  pending: boolean;
  onRebase: () => void;
};

/** フォームの上に出す、ほかの人が先に更新したという知らせ。衝突していなければ、何も出さない。 */
export function EditConflictNotice({ edit }: { edit: TaskEditState }) {
  if (!edit.conflict) return null;
  return (
    <Alert variant="err" data-testid="edit-conflict">
      {TASK_EDIT_CONFLICT_MESSAGE}
    </Alert>
  );
}

/** フォームの下に出す、相手が変えた項目の表。衝突していなければ、何も出さない。 */
export function EditConflictDiff({ edit, users, pending, onRebase }: Props) {
  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);
  if (!edit.conflict) return null;
  const rows = conflictRows(edit.base, taskToEditValues(edit.conflict), edit.values, userNames);
  return (
    <section
      aria-labelledby="edit-conflict-heading"
      data-testid="edit-conflict-diff"
      className="flex flex-col gap-2"
    >
      <h3 id="edit-conflict-heading">相手が変えた項目</h3>
      {rows.length === 0 ? (
        <p>{TASK_EDIT_NO_CHANGED_FIELDS_MESSAGE}</p>
      ) : (
        <ConflictTable rows={rows} />
      )}
      <p>
        「今の値で編集し直す」を押すと、相手が変えた項目は今の値になり、ほかの項目はあなたの入力のまま残ります。確かめてから保存してください。
      </p>
      <Button onClick={onRebase} disabled={pending} className="self-start">
        今の値で編集し直す
      </Button>
    </section>
  );
}

/** 相手が変えた項目を、1 行に 1 項目で並べる。 */
function ConflictTable({ rows }: { rows: ConflictRow[] }) {
  return (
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
  );
}
