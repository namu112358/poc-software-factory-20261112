// タスクの詳細の見出し（題名・番号）と、項目の一覧（ステータス・担当者・期限など）。
import { Badge } from "@ds/components/badge/badge";
import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from "@ds/components/description-list/description-list";
import type { ReactNode } from "react";

import { isDueSoon, isOverdue, todayInJapan } from "@/lib/task-dates";
import {
  formatCompletedAt,
  formatEstimate,
  formatJstDateTime,
  formatTaskNumber,
} from "@/lib/task-format";
import { PRIORITY_LABELS, STATUS_LABELS, type Task } from "@/lib/task-types";
import { getUser } from "@/lib/users";

/** 題名と番号。アーカイブ済みなら、その印も出す。 */
export function TaskHeading({ task }: { task: Task }) {
  return (
    <h1>
      <span data-testid="task-title">{task.title}</span>{" "}
      <span data-testid="task-number" className="font-normal text-muted">
        {formatTaskNumber(task.id)}
      </span>
      {task.archived && (
        <>
          {" "}
          <Badge data-testid="archived-label" className="align-middle">
            アーカイブ済み
          </Badge>
        </>
      )}
    </h1>
  );
}

type ItemProps = { term: string; testId: string; className?: string; children: ReactNode };

/** 項目の名前と値の 1 組。 */
function SummaryItem({ term, testId, className, children }: ItemProps) {
  return (
    <DescriptionItem>
      <DescriptionTerm>{term}</DescriptionTerm>
      <DescriptionDetails data-testid={testId} className={className}>
        {children}
      </DescriptionDetails>
    </DescriptionItem>
  );
}

/** 期限に添える印（期限切れ・期限が近い）。 */
function DueBadges({ task }: { task: Task }) {
  const today = todayInJapan();
  return (
    <>
      {isOverdue(task, today) && (
        <>
          {" "}
          <Badge variant="err" data-testid="overdue">
            期限切れ
          </Badge>
        </>
      )}
      {isDueSoon(task, today) && (
        <>
          {" "}
          <Badge variant="warn" data-testid="due-soon">
            期限が近い
          </Badge>
        </>
      )}
    </>
  );
}

/** タスクの項目の一覧。 */
export function TaskSummary({ task }: { task: Task }) {
  const assignee = getUser(task.assignee);
  return (
    <DescriptionList className="my-4 max-w-160">
      <SummaryItem term="ステータス" testId="task-status">
        {STATUS_LABELS[task.status]}
      </SummaryItem>
      <SummaryItem term="担当者" testId="task-assignee">
        {assignee?.name ?? task.assignee}
      </SummaryItem>
      <SummaryItem term="優先度" testId="task-priority">
        {PRIORITY_LABELS[task.priority]}
      </SummaryItem>
      <SummaryItem term="期限" testId="task-due-date" className="tabular-nums">
        {task.dueDate}
        <DueBadges task={task} />
      </SummaryItem>
      <SummaryItem term="見積もり時間" testId="task-estimate">
        {formatEstimate(task.estimateMinutes)}
      </SummaryItem>
      <SummaryItem term="作成" testId="created-at" className="tabular-nums">
        {formatJstDateTime(task.createdAt)}
      </SummaryItem>
      <SummaryItem term="更新" testId="updated-at" className="tabular-nums">
        {formatJstDateTime(task.updatedAt)}
      </SummaryItem>
      <SummaryItem term="完了" testId="completed-at" className="tabular-nums">
        {formatCompletedAt(task)}
      </SummaryItem>
    </DescriptionList>
  );
}
