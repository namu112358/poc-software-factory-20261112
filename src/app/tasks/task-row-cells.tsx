// タスク一覧の表の、中身に条件や印があるセル（題名・ステータス・優先度・期限・タグ）。
// クラス（c-…）と data-label は、狭い画面で行を積む CSS（task-table.tsx）が使う。
import { Badge } from "@ds/components/badge/badge";
import { TableCell } from "@ds/components/table/table";
import { Fragment } from "react";

import { formatDaysLeft, isOverdue } from "@/lib/task-dates";
import { formatMemoPreview, memoTooltip, priorityFontWeight } from "@/lib/task-format";
import { PRIORITY_LABELS, STATUS_LABELS, type Task } from "@/lib/task-types";

/** 題名（詳細へのリンク）。アーカイブ済みの印と、メモの書き出しも出す。 */
export function TitleCell({ task }: { task: Task }) {
  const memoPreview = formatMemoPreview(task.memo);
  return (
    <TableCell role="cell" className="c-title">
      <a
        href={`/tasks/${task.id}`}
        title={memoTooltip(task.memo)}
        className={task.status === "done" ? "text-inherit" : undefined}
      >
        {task.title}
      </a>
      {task.archived && (
        <>
          {" "}
          <Badge data-testid="archived-label">アーカイブ済み</Badge>
        </>
      )}
      {memoPreview !== null && (
        <small data-testid="memo-preview" className="block text-xs text-muted">
          {memoPreview}
        </small>
      )}
    </TableCell>
  );
}

export function StatusCell({ status }: { status: Task["status"] }) {
  return (
    <TableCell role="cell" className="c-status" data-label="ステータス">
      <Badge variant={status === "done" ? "ok" : "neutral"}>{STATUS_LABELS[status]}</Badge>
    </TableCell>
  );
}

/** 優先度。高いものほど太い字にする。 */
export function PriorityCell({ priority }: { priority: Task["priority"] }) {
  return (
    <TableCell
      role="cell"
      className="c-priority"
      data-label="優先度"
      data-testid="task-priority"
      style={{ fontWeight: priorityFontWeight(priority) }}
    >
      {PRIORITY_LABELS[priority]}
    </TableCell>
  );
}

/** 期限。期限切れの印と、残りの日数も出す。 */
export function DueCell({ task, today }: { task: Task; today: string }) {
  const daysLeft = formatDaysLeft(task, today);
  return (
    <TableCell role="cell" className="c-due tabular-nums" data-label="期限">
      {task.dueDate}
      {isOverdue(task, today) && (
        <>
          {" "}
          <Badge variant="err" data-testid="overdue">
            期限切れ
          </Badge>
        </>
      )}
      {daysLeft && (
        <>
          {" "}
          <span data-testid="days-left" className="text-sm text-muted">
            {daysLeft}
          </span>
        </>
      )}
    </TableCell>
  );
}

/** タグ。押すと、そのタグで絞り込む。タグの間は読点で区切る。 */
export function TagsCell({ names }: { names: string[] }) {
  return (
    <TableCell role="cell" className="c-tags">
      {names.map((name, i) => (
        <Fragment key={name}>
          {i > 0 && "、"}
          <a href={`/tasks?tag=${encodeURIComponent(name)}`} data-testid="task-tag">
            {name}
          </a>
        </Fragment>
      ))}
    </TableCell>
  );
}
