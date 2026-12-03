// タスクの詳細の、コメントの節（一覧・編集の前の本文・投稿フォーム・削除したコメント）。
import {
  Feed,
  FeedActions,
  FeedAuthor,
  FeedBody,
  FeedItem,
  FeedMeta,
} from "@ds/components/feed/feed";

import { commentPreview } from "@/lib/comment-delete";
import {
  commentEditedLabel,
  listCommentRevisions,
  listComments,
  listDeletedComments,
  splitCommentBody,
  type Comment,
  type CommentRevision,
  type DeletedComment,
} from "@/lib/comments";
import { RESTORE_DAYS } from "@/lib/task-dates";
import { formatJstDateTime } from "@/lib/task-format";

import {
  CommentForm,
  DeleteCommentButton,
  EditCommentForm,
  RestoreCommentButton,
} from "./comments";

type Props = { taskId: number; userId: string };

/** コメントの節。編集・削除・元に戻すボタンは、書いた本人にだけ出す。 */
export function CommentsSection({ taskId, userId }: Props) {
  const comments = listComments(taskId);
  const revisions = listCommentRevisions(taskId);
  return (
    <section>
      <h2>コメント</h2>
      {comments.length === 0 ? (
        <p>コメントはまだありません。</p>
      ) : (
        <Feed aria-label="コメント" className="mb-4 max-w-160">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              revisions={revisions.get(c.id) ?? []}
              own={c.author === userId}
            />
          ))}
        </Feed>
      )}
      <CommentForm taskId={taskId} />
      <DeletedComments taskId={taskId} userId={userId} />
    </section>
  );
}

type ItemProps = { comment: Comment; revisions: CommentRevision[]; own: boolean };

/** コメントの 1 件。本文の中の URL はリンクにする。 */
function CommentItem({ comment: c, revisions, own }: ItemProps) {
  return (
    <FeedItem data-testid="comment">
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
      {revisions.length > 0 && <CommentRevisions revisions={revisions} />}
      {own && (
        <FeedActions>
          <EditCommentForm taskId={c.taskId} commentId={c.id} body={c.body} />
          <DeleteCommentButton taskId={c.taskId} commentId={c.id} body={c.body} />
        </FeedActions>
      )}
    </FeedItem>
  );
}

/** 編集の前の本文。開くまでは件数だけを出す。 */
function CommentRevisions({ revisions }: { revisions: CommentRevision[] }) {
  return (
    <details data-testid="comment-revisions" className="text-sm">
      <summary className="cursor-pointer text-muted">
        編集の前の本文（{revisions.length} 件）
      </summary>
      <Feed as="ol" aria-label="編集の前の本文" className="mt-2 ml-4">
        {revisions.map((r, i) => (
          <FeedItem key={i} data-testid="comment-revision">
            <FeedMeta>
              <span>
                <time dateTime={r.editedAt}>{formatJstDateTime(r.editedAt)}</time> に編集する前
              </span>
            </FeedMeta>
            <FeedBody>{r.body}</FeedBody>
          </FeedItem>
        ))}
      </Feed>
    </details>
  );
}

/** 削除したコメント。1 件も無ければ、何も出さない。 */
function DeletedComments({ taskId, userId }: Props) {
  const deleted = listDeletedComments(taskId);
  if (deleted.length === 0) return null;
  return (
    <section aria-labelledby="deleted-comments-heading">
      <h3 id="deleted-comments-heading">削除したコメント</h3>
      <p>削除してから {RESTORE_DAYS} 日のあいだは、書いた本人が元に戻せます。</p>
      <Feed aria-label="削除したコメント" className="max-w-160">
        {deleted.map((c) => (
          <DeletedCommentItem key={c.id} taskId={taskId} comment={c} own={c.author === userId} />
        ))}
      </Feed>
    </section>
  );
}

type DeletedItemProps = { taskId: number; comment: DeletedComment; own: boolean };

function DeletedCommentItem({ taskId, comment: c, own }: DeletedItemProps) {
  return (
    <FeedItem data-testid="deleted-comment">
      <FeedBody>
        「{commentPreview(c.body)}」 — {c.authorName}、
        <time dateTime={c.deletedAt}>{formatJstDateTime(c.deletedAt)}</time> に削除
      </FeedBody>
      {own && (
        <FeedActions>
          <RestoreCommentButton taskId={taskId} commentId={c.id} />
        </FeedActions>
      )}
    </FeedItem>
  );
}
