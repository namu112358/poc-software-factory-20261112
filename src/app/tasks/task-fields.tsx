// タスクのフォームで使う、選ぶ欄（ステータス・担当者・優先度）と、その選択肢。
// 作成・編集・一覧の絞り込み・まとめて変更で、同じ選択肢を出す。
import { Select } from "@ds/components/select/select";
import type { ComponentProps } from "react";

import { PRIORITY_LABELS, STATUS_LABELS, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/task-types";

export type UserOption = { id: string; name: string; label?: string };

type SelectFieldProps = Omit<ComponentProps<typeof Select>, "label" | "name" | "children">;

/** ステータスの選択肢。 */
export function StatusOptions() {
  return TASK_STATUSES.map((s) => (
    <option key={s} value={s}>
      {STATUS_LABELS[s]}
    </option>
  ));
}

/** 担当者の選択肢。停止中の印などが付いた label があれば、それを出す。 */
export function UserOptions({ users }: { users: UserOption[] }) {
  return users.map((u) => (
    <option key={u.id} value={u.id}>
      {u.label ?? u.name}
    </option>
  ));
}

/** 優先度の選択肢。 */
export function PriorityOptions() {
  return TASK_PRIORITIES.map((p) => (
    <option key={p} value={p}>
      {PRIORITY_LABELS[p]}
    </option>
  ));
}

/** 「ステータス」の欄。 */
export function StatusSelect(props: SelectFieldProps) {
  return (
    <Select label="ステータス" name="status" {...props}>
      <StatusOptions />
    </Select>
  );
}

/** 「担当者」の欄。 */
export function AssigneeSelect({ users, ...props }: SelectFieldProps & { users: UserOption[] }) {
  return (
    <Select label="担当者" name="assignee" {...props}>
      <UserOptions users={users} />
    </Select>
  );
}

/** 「優先度」の欄。 */
export function PrioritySelect(props: SelectFieldProps) {
  return (
    <Select label="優先度" name="priority" {...props}>
      <PriorityOptions />
    </Select>
  );
}
