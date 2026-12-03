import { Button } from "@ds/components/button/button";
import Link from "next/link";

import { bulkSelectionKey } from "@/lib/bulk-select";
import { exportHref } from "@/lib/export";
import { listAssigneeOptions } from "@/lib/members";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";
import { listTagCounts } from "@/lib/tags";
import { countOverdue, todayInJapan } from "@/lib/task-dates";
import {
  TASK_LIST_HELP,
  countUnestimated,
  formatCurrentUser,
  formatDoneCount,
  formatEstimateTotal,
  formatOverdueCount,
  formatTaskCount,
  formatUnestimatedCount,
  sumEstimateMinutes,
} from "@/lib/task-format";
import { listTasks } from "@/lib/task-read";
import { type Task } from "@/lib/task-types";
import { RESET_TASK_VIEW_HREF } from "@/lib/task-view-prefs";
import { clearFilterHref } from "@/lib/tasks";

import { BulkBar, BulkSelection } from "./BulkActions";
import { MyAttentionSection, NewlyAssignedSection } from "./my-attention";
import { TaskFilterForm } from "./task-filter-form";
import {
  readTaskListFilters,
  type TaskListFilters,
  type TaskListParams,
} from "./task-list-filters";
import { TaskTable } from "./task-table";

type Props = { searchParams: Promise<TaskListParams> };

export const metadata = { title: formatPageTitle("タスク一覧") };

export default async function TasksPage({ searchParams }: Props) {
  const user = await requireUser();
  const filters = readTaskListFilters(user.id, await searchParams);
  const allTags = listTagCounts();
  const tasks = listTasks({ ...filters, qInComments: true });
  const today = todayInJapan();

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>タスク一覧</h1>
      <p data-testid="current-user">{formatCurrentUser(user.name)}</p>
      <p data-testid="list-help">{TASK_LIST_HELP}</p>
      <NewlyAssignedSection userId={user.id} />
      <MyAttentionSection userId={user.id} today={today} />
      <p>
        <Button asChild variant="primary" className="no-underline">
          <Link href="/tasks/new" data-testid="new-task-link">
            新しいタスク
          </Link>
        </Button>
      </p>
      <TagFilterNote tags={filters.tags} />
      <TaskFilterForm filters={filters} allTags={allTags} />
      <ListHeader tasks={tasks} filters={filters} today={today} />
      <BulkSelection key={bulkSelectionKey(filters)} visibleIds={tasks.map((t) => t.id)}>
        <BulkBar users={listAssigneeOptions()} />
        <TaskTable tasks={tasks} today={today} />
      </BulkSelection>
      <ListFooter tasks={tasks} />
    </main>
  );
}

/** タグで絞り込んでいるときに、どのタグかを知らせる。絞り込んでいなければ、何も出さない。 */
function TagFilterNote({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <p>
      <span data-testid="tag-filter">
        {tags.map((t) => `タグ「${t}」`).join("・")}
        {tags.length > 1 ? "がすべて付いた" : "の"}タスク
      </span>{" "}
      <a href={RESET_TASK_VIEW_HREF}>すべてのタスク</a>
    </p>
  );
}

type HeaderProps = { tasks: Task[]; filters: TaskListFilters; today: string };

/** 表の上に出す、件数・CSV のリンク・期限切れの件数。 */
function ListHeader({ tasks, filters, today }: HeaderProps) {
  const { status, assignees, tags, q, due, sort } = filters;
  const overdueText = formatOverdueCount(countOverdue(tasks, today));
  return (
    <>
      <p data-testid="task-count">{formatTaskCount(tasks.length)}</p>
      <p>
        <a href={exportHref({ status, assignees, tags, q, due, sort })} data-testid="export-link">
          CSV でダウンロード
        </a>
      </p>
      {overdueText !== null && (
        <p>
          <strong data-testid="overdue-count" className="text-err">
            {overdueText}
          </strong>
        </p>
      )}
    </>
  );
}

/** 表の下に出す、見積もりの合計・完了の件数と、0 件のときの知らせ。 */
function ListFooter({ tasks }: { tasks: Task[] }) {
  const unestimatedText = formatUnestimatedCount(countUnestimated(tasks));
  const clearHref = clearFilterHref(tasks.length);
  return (
    <>
      <p data-testid="estimate-total">
        見積もりの合計: {formatEstimateTotal(sumEstimateMinutes(tasks))}
        {unestimatedText !== null && (
          <>
            {" "}
            <span data-testid="unestimated-count">{unestimatedText}</span>
          </>
        )}
      </p>
      <p data-testid="done-count">{formatDoneCount(tasks)}</p>
      {tasks.length === 0 && (
        <p>
          該当するタスクはありません。
          {clearHref !== null && (
            <>
              {" "}
              <a href={clearHref} data-testid="clear-filter">
                絞り込みを解除する
              </a>
            </>
          )}
        </p>
      )}
    </>
  );
}
