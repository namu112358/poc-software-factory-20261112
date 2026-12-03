import { Badge } from "@ds/components/badge/badge";
import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from "@ds/components/description-list/description-list";
import {
  Feed,
  FeedActions,
  FeedAuthor,
  FeedBody,
  FeedItem,
  FeedMeta,
} from "@ds/components/feed/feed";
import { notFound } from "next/navigation";

import { formatAssigneeChange, listAssigneeChanges } from "@/lib/assignee-history";
import { commentPreview } from "@/lib/comment-delete";
import {
  commentEditedLabel,
  listCommentRevisions,
  listComments,
  listDeletedComments,
  splitCommentBody,
} from "@/lib/comments";
import { listExtensions } from "@/lib/extensions";
import { listAssigneeOptions } from "@/lib/members";
import { formatTaskDetailTitle } from "@/lib/page-title";
import { getCurrentUser, requireUser } from "@/lib/session";
import { listTags, listTagSuggestions } from "@/lib/tags";
import {
  canRequestExtension,
  extensionResultLabel,
  findPendingExtension,
  pendingExtensionLabel,
  recentExtensionResults,
} from "@/lib/task-extension-panel";
import { backToTaskListHref } from "@/lib/task-list-anchor";
import {
  PRIORITY_LABELS,
  RESTORE_DAYS,
  STATUS_LABELS,
  formatCompletedAt,
  formatEstimate,
  formatJstDateTime,
  formatTaskNumber,
  getTask,
  isDueSoon,
  isOverdue,
  parseTaskId,
  todayInJapan,
} from "@/lib/tasks";
import { getUser } from "@/lib/users";

import { ArchiveButton } from "./archive";
import {
  CommentForm,
  DeleteCommentButton,
  EditCommentForm,
  RestoreCommentButton,
} from "./comments";
import { DeleteTaskButton } from "./delete";
import { DuplicateButton } from "./duplicate";
import { EditTaskForm } from "./edit-form";
import { ExtensionRequestForm } from "./extension-form";
import { RemoveTagButton, TagForm } from "./tags";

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
  const assignee = getUser(task.assignee);
  const comments = listComments(task.id);
  const deletedComments = listDeletedComments(task.id);
  const commentRevisions = listCommentRevisions(task.id);
  const tags = listTags(task.id);
  const tagSuggestions = listTagSuggestions(task.id);
  const assigneeChanges = listAssigneeChanges(task.id);
  const extensions = listExtensions(task.id);
  const pendingExtension = findPendingExtension(extensions);
  const extensionResults = recentExtensionResults(extensions);

  return (
    <main id="main-content" tabIndex={-1}>
      <p>
        <a href={backToTaskListHref(task.id)}>← タスク一覧へ戻る</a>
      </p>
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
      <DescriptionList className="my-4 max-w-160">
        <DescriptionItem>
          <DescriptionTerm>ステータス</DescriptionTerm>
          <DescriptionDetails data-testid="task-status">
            {STATUS_LABELS[task.status]}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>担当者</DescriptionTerm>
          <DescriptionDetails data-testid="task-assignee">
            {assignee?.name ?? task.assignee}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>優先度</DescriptionTerm>
          <DescriptionDetails data-testid="task-priority">
            {PRIORITY_LABELS[task.priority]}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>期限</DescriptionTerm>
          <DescriptionDetails data-testid="task-due-date" className="tabular-nums">
            {task.dueDate}
            {isOverdue(task, todayInJapan()) && (
              <>
                {" "}
                <Badge variant="err" data-testid="overdue">
                  期限切れ
                </Badge>
              </>
            )}
            {isDueSoon(task, todayInJapan()) && (
              <>
                {" "}
                <Badge variant="warn" data-testid="due-soon">
                  期限が近い
                </Badge>
              </>
            )}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>見積もり時間</DescriptionTerm>
          <DescriptionDetails data-testid="task-estimate">
            {formatEstimate(task.estimateMinutes)}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>作成</DescriptionTerm>
          <DescriptionDetails data-testid="created-at" className="tabular-nums">
            {formatJstDateTime(task.createdAt)}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>更新</DescriptionTerm>
          <DescriptionDetails data-testid="updated-at" className="tabular-nums">
            {formatJstDateTime(task.updatedAt)}
          </DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>完了</DescriptionTerm>
          <DescriptionDetails data-testid="completed-at" className="tabular-nums">
            {formatCompletedAt(task)}
          </DescriptionDetails>
        </DescriptionItem>
      </DescriptionList>
      <EditTaskForm task={task} users={listAssigneeOptions(undefined, undefined, task.assignee)} />
      <div className="my-4 flex flex-wrap items-center gap-2">
        <DuplicateButton taskId={task.id} />{" "}
        <ArchiveButton taskId={task.id} archived={task.archived} updatedAt={task.updatedAt} />{" "}
        <DeleteTaskButton taskId={task.id} title={task.title} />
      </div>
      <section>
        <h2>メモ</h2>
        {task.memo === "" ? (
          <p>メモはありません。</p>
        ) : (
          <p data-testid="memo" className="whitespace-pre-wrap">
            {task.memo}
          </p>
        )}
      </section>
      <section>
        <h2>期限の延長</h2>
        {pendingExtension ? (
          <p data-testid="extension-pending">
            {pendingExtensionLabel(pendingExtension.newDueDate)}
          </p>
        ) : (
          canRequestExtension(task.assignee, user.id, extensions) && (
            <ExtensionRequestForm taskId={task.id} currentDueDate={task.dueDate} />
          )
        )}
        {extensionResults.length > 0 && (
          <Feed aria-label="延長の申請の結果" className="mt-4 max-w-160">
            {extensionResults.map((e) => (
              <FeedItem key={e.id} data-testid="extension-result">
                <FeedBody>{extensionResultLabel(e)}</FeedBody>
              </FeedItem>
            ))}
          </Feed>
        )}
      </section>
      <section>
        <h2>担当者の履歴</h2>
        {assigneeChanges.length === 0 ? (
          <p>変更はありません</p>
        ) : (
          <Feed as="ol" aria-label="担当者の履歴" className="max-w-160">
            {assigneeChanges.map((c) => (
              <FeedItem key={c.id} data-testid="assignee-change">
                <FeedBody>{formatAssigneeChange(c)}</FeedBody>
              </FeedItem>
            ))}
          </Feed>
        )}
      </section>
      <section>
        <h2>タグ</h2>
        {tags.length === 0 ? (
          <p>タグはまだありません。</p>
        ) : (
          <ul>
            {tags.map((name) => (
              <li key={name}>
                <span data-testid="tag">{name}</span>{" "}
                <RemoveTagButton taskId={task.id} name={name} />
              </li>
            ))}
          </ul>
        )}
        <TagForm taskId={task.id} suggestions={tagSuggestions} />
      </section>
      <section>
        <h2>コメント</h2>
        {comments.length === 0 ? (
          <p>コメントはまだありません。</p>
        ) : (
          <Feed aria-label="コメント" className="mb-4 max-w-160">
            {comments.map((c) => (
              <FeedItem key={c.id} data-testid="comment">
                <FeedMeta>
                  <FeedAuthor>{c.authorName}</FeedAuthor>{" "}
                  <time dateTime={c.createdAt}>{formatJstDateTime(c.createdAt)}</time>
                  {commentEditedLabel(c)}
                </FeedMeta>
                <FeedBody>
                  {splitCommentBody(c.body).map((part, i) =>
                    part.type === "link" ? (
                      <a key={i} href={part.url} target="_blank" rel="noopener noreferrer">
                        {part.url}
                      </a>
                    ) : (
                      part.text
                    ),
                  )}
                </FeedBody>
                {(commentRevisions.get(c.id)?.length ?? 0) > 0 && (
                  <details data-testid="comment-revisions" className="text-sm">
                    <summary className="cursor-pointer text-muted">
                      編集の前の本文（{commentRevisions.get(c.id)!.length} 件）
                    </summary>
                    <Feed as="ol" aria-label="編集の前の本文" className="mt-2 ml-4">
                      {commentRevisions.get(c.id)!.map((r, i) => (
                        <FeedItem key={i} data-testid="comment-revision">
                          <FeedMeta>
                            <span>
                              <time dateTime={r.editedAt}>{formatJstDateTime(r.editedAt)}</time>{" "}
                              に編集する前
                            </span>
                          </FeedMeta>
                          <FeedBody>{r.body}</FeedBody>
                        </FeedItem>
                      ))}
                    </Feed>
                  </details>
                )}
                {c.author === user.id && (
                  <FeedActions>
                    <EditCommentForm taskId={task.id} commentId={c.id} body={c.body} />
                    <DeleteCommentButton taskId={task.id} commentId={c.id} body={c.body} />
                  </FeedActions>
                )}
              </FeedItem>
            ))}
          </Feed>
        )}
        <CommentForm taskId={task.id} />
        {deletedComments.length > 0 && (
          <section aria-labelledby="deleted-comments-heading">
            <h3 id="deleted-comments-heading">削除したコメント</h3>
            <p>削除してから {RESTORE_DAYS} 日のあいだは、書いた本人が元に戻せます。</p>
            <Feed aria-label="削除したコメント" className="max-w-160">
              {deletedComments.map((c) => (
                <FeedItem key={c.id} data-testid="deleted-comment">
                  <FeedBody>
                    「{commentPreview(c.body)}」 — {c.authorName}、
                    <time dateTime={c.deletedAt}>{formatJstDateTime(c.deletedAt)}</time> に削除
                  </FeedBody>
                  {c.author === user.id && (
                    <FeedActions>
                      <RestoreCommentButton taskId={task.id} commentId={c.id} />
                    </FeedActions>
                  )}
                </FeedItem>
              ))}
            </Feed>
          </section>
        )}
      </section>
    </main>
  );
}
