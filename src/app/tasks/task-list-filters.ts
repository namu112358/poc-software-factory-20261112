import { parseDueFilter } from "@/lib/task-dates";
// タスク一覧の絞り込みの条件を、URL のクエリから読む。
import { parseIncludeArchived } from "@/lib/task-query";
import { isTaskStatus, type TaskDueFilter, type TaskSort, type TaskStatus } from "@/lib/task-types";
import { parseAssignees, parseKeyword, parseSort, parseTagFilters } from "@/lib/task-validation";
import { resolveTaskViewQuery } from "@/lib/task-view-prefs";

/** タスク一覧の URL のクエリ。 */
export type TaskListParams = {
  status?: string;
  assignee?: string | string[];
  tag?: string | string[];
  q?: string;
  due?: string;
  sort?: string;
  archived?: string;
  reset?: string;
};

/** 検証を済ませた、一覧の絞り込みと並び順の条件。 */
export type TaskListFilters = {
  status: TaskStatus | undefined;
  assignees: string[];
  tags: string[];
  q: string | undefined;
  due: TaskDueFilter | undefined;
  sort: TaskSort;
  includeArchived: boolean;
};

/**
 * 一覧で使う条件を決める。URL に条件が無ければ、その人が前に使った条件を使う（`reset=1` なら条件なしに戻す）。
 * 不正な値は「指定なし」として扱う。
 */
export function readTaskListFilters(userId: string, rawParams: TaskListParams): TaskListFilters {
  const params = resolveTaskViewQuery(userId, rawParams, rawParams.reset === "1") as TaskListParams;
  return {
    status: isTaskStatus(params.status) ? params.status : undefined,
    assignees: parseAssignees(params.assignee),
    tags: parseTagFilters(params.tag),
    q: parseKeyword(params.q),
    due: parseDueFilter(params.due),
    sort: parseSort(params.sort),
    includeArchived: parseIncludeArchived(params.archived),
  };
}
