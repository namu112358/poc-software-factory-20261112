import { notFound } from "next/navigation";

import { listAssigneeOptions } from "@/lib/members";
import { formatTaskDetailTitle } from "@/lib/page-title";
import { getCurrentUser, requireUser } from "@/lib/session";
import { backToTaskListHref } from "@/lib/task-list-anchor";
import { getTask } from "@/lib/task-read";
import { parseTaskId } from "@/lib/task-validation";

import { ArchiveButton } from "./archive";
import { CommentsSection } from "./comment-list";
import { DeleteTaskButton } from "./delete";
import { DuplicateButton } from "./duplicate";
import { EditTaskForm } from "./edit-form";
import {
  AssigneeHistorySection,
  ExtensionSection,
  MemoSection,
  TagsSection,
} from "./task-sections";
import { TaskHeading, TaskSummary } from "./task-summary";

export async function generateMetadata({ params }: Props) {
  const user = await getCurrentUser();
  const id = parseTaskId((await params).id);
  return {
    title: formatTaskDetailTitle(user !== undefined, () =>
      id === undefined ? undefined : getTask(id),
    ),
  };
}

type Props = {
  params: Promise<{ id: string }>;
};

export default async function TaskDetailPage({ params }: Props) {
  const user = await requireUser();
  const id = parseTaskId((await params).id);
  const task = id === undefined ? undefined : getTask(id);
  if (!task) notFound();

  return (
    <main id="main-content" tabIndex={-1}>
      <p>
        <a href={backToTaskListHref(task.id)}>← タスク一覧へ戻る</a>
      </p>
      <TaskHeading task={task} />
      <TaskSummary task={task} />
      <EditTaskForm task={task} users={listAssigneeOptions(undefined, undefined, task.assignee)} />
      <div className="my-4 flex flex-wrap items-center gap-2">
        <DuplicateButton taskId={task.id} />{" "}
        <ArchiveButton taskId={task.id} archived={task.archived} updatedAt={task.updatedAt} />{" "}
        <DeleteTaskButton taskId={task.id} title={task.title} />
      </div>
      <MemoSection memo={task.memo} />
      <ExtensionSection task={task} userId={user.id} />
      <AssigneeHistorySection taskId={task.id} />
      <TagsSection taskId={task.id} />
      <CommentsSection taskId={task.id} userId={user.id} />
    </main>
  );
}
