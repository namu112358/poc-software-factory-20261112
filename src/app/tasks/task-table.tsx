// タスク一覧の表。行ごとのセルは task-row-cells.tsx にある。
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import { listCommentersByTask } from "@/lib/comments";
import { listSuspendedUserIds, withSuspendedMark } from "@/lib/members";
import { listTagsByTask } from "@/lib/tags";
import { assigneeName, formatEstimate, formatJstDate, taskRowDoneAttr } from "@/lib/task-format";
import { taskRowAnchorId } from "@/lib/task-list-anchor";
import { listAssignees } from "@/lib/task-read";
import { type Task } from "@/lib/task-types";

import { BulkCheckbox } from "./BulkActions";
import { DueCell, PriorityCell, StatusCell, TagsCell, TitleCell } from "./task-row-cells";

// 狭い画面（600px 未満）では、表の 1 行を「題名の段」と「ステータス・担当者・期限・優先度の段」に積む。
// 表のタグ（table・th・td）はそのまま使う。広い画面の表は変えない。
// 表・行・セルに role を重ねて付けているのは、下の CSS が display を変えると、ブラウザによっては表として読み上げられなくなるため。
const TASK_LIST_CSS = `@media (max-width:599px){
.task-list,.task-list thead,.task-list tbody{display:block}
.task-list thead tr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.task-list tbody tr{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;padding:6px 0 6px 32px;border-bottom:1px solid var(--border)}
.task-list td{display:block;padding:0}
.task-list td.c-select{flex:0 0 16px;margin-left:-28px;margin-right:-4px;align-self:center;line-height:0}
.task-list td.c-select [data-slot=checkbox]{display:flex}
.task-list td.c-title{flex:1 1 calc(100% - 44px);min-width:0;overflow-wrap:anywhere}
.task-list td.c-tags{flex:1 0 100%}
.task-list td.c-tags:empty,.task-list td.c-created,.task-list td.c-estimate,.task-list td.c-commenters{display:none}
.task-list td.c-status,.task-list td.c-assignee,.task-list td.c-due,.task-list td.c-priority{font-size:.875rem}
.task-list td.c-status::before,.task-list td.c-assignee::before,.task-list td.c-due::before,.task-list td.c-priority::before{content:attr(data-label) "：";color:var(--muted)}
}`;

/** 行に出す、タスクのほかの表から引いた値。 */
type RowExtras = {
  /** 担当者の名前。ログインを停止した人には、その印を付ける。 */
  assigneeLabel: string;
  tags: string[];
  commenters: string[];
};

export function TaskTable({ tasks, today }: { tasks: Task[]; today: string }) {
  const ids = tasks.map((t) => t.id);
  const tagsByTask = listTagsByTask(ids);
  const commentersByTask = listCommentersByTask(ids);
  const assignees = listAssignees();
  const suspendedIds = listSuspendedUserIds();
  const extrasOf = (task: Task): RowExtras => ({
    assigneeLabel: withSuspendedMark(
      assigneeName(task.assignee, assignees),
      suspendedIds.has(task.assignee),
    ),
    tags: tagsByTask.get(task.id) ?? [],
    commenters: commentersByTask.get(task.id) ?? [],
  });
  return (
    <>
      <style>{TASK_LIST_CSS}</style>
      <Table role="table" className="task-list" aria-label="タスク">
        <TaskTableHeader />
        <TableBody role="rowgroup">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} today={today} extras={extrasOf(task)} />
          ))}
        </TableBody>
      </Table>
    </>
  );
}

function TaskTableHeader() {
  return (
    <TableHeader role="rowgroup">
      <TableRow role="row">
        <TableHead role="columnheader">選択</TableHead>
        <TableHead role="columnheader">タイトル</TableHead>
        <TableHead role="columnheader">ステータス</TableHead>
        <TableHead role="columnheader">担当者</TableHead>
        <TableHead role="columnheader">優先度</TableHead>
        <TableHead role="columnheader">期限</TableHead>
        <TableHead role="columnheader">作成日</TableHead>
        <TableHead role="columnheader" align="right">
          見積もり
        </TableHead>
        <TableHead role="columnheader">タグ</TableHead>
        <TableHead role="columnheader">コメントした人</TableHead>
      </TableRow>
    </TableHeader>
  );
}

/** タスクの 1 行。完了のタスクは、行の文字を薄くする。 */
function TaskRow({ task, today, extras }: { task: Task; today: string; extras: RowExtras }) {
  return (
    <TableRow
      role="row"
      id={taskRowAnchorId(task.id)}
      data-testid="task-row"
      className={
        task.status === "done" ? "scroll-mt-4 align-top text-faint" : "scroll-mt-4 align-top"
      }
      {...taskRowDoneAttr(task.status)}
    >
      <TableCell role="cell" className="c-select">
        <BulkCheckbox id={task.id} title={task.title} />
      </TableCell>
      <TitleCell task={task} />
      <StatusCell status={task.status} />
      <TableCell role="cell" className="c-assignee" data-label="担当者" data-testid="task-assignee">
        {extras.assigneeLabel}
      </TableCell>
      <PriorityCell priority={task.priority} />
      <DueCell task={task} today={today} />
      <TableCell role="cell" className="c-created tabular-nums" data-testid="created-at">
        {formatJstDate(task.createdAt)}
      </TableCell>
      <TableCell role="cell" className="c-estimate" align="right" data-testid="task-estimate">
        {formatEstimate(task.estimateMinutes)}
      </TableCell>
      <TagsCell names={extras.tags} />
      <TableCell role="cell" className="c-commenters" data-testid="commenters">
        {extras.commenters.join("、")}
      </TableCell>
    </TableRow>
  );
}
