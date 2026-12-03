// タスクの詳細の、メモ・期限の延長・担当者の履歴・タグの節。
import { Feed, FeedBody, FeedItem } from "@ds/components/feed/feed";

import { formatAssigneeChange, listAssigneeChanges } from "@/lib/assignee-history";
import { listExtensions } from "@/lib/extensions";
import { listTags, listTagSuggestions } from "@/lib/tags";
import {
  canRequestExtension,
  extensionResultLabel,
  findPendingExtension,
  pendingExtensionLabel,
  recentExtensionResults,
} from "@/lib/task-extension-panel";
import type { Task } from "@/lib/task-types";

import { ExtensionRequestForm } from "./extension-form";
import { RemoveTagButton, TagForm } from "./tags";

export function MemoSection({ memo }: { memo: string }) {
  return (
    <section>
      <h2>メモ</h2>
      {memo === "" ? (
        <p>メモはありません。</p>
      ) : (
        <p data-testid="memo" className="whitespace-pre-wrap">
          {memo}
        </p>
      )}
    </section>
  );
}

/** 期限の延長。承認待ちの申請があればその知らせ、無ければ、申請できる人にだけフォームを出す。 */
export function ExtensionSection({ task, userId }: { task: Task; userId: string }) {
  const extensions = listExtensions(task.id);
  const pending = findPendingExtension(extensions);
  const results = recentExtensionResults(extensions);
  return (
    <section>
      <h2>期限の延長</h2>
      {pending ? (
        <p data-testid="extension-pending">{pendingExtensionLabel(pending.newDueDate)}</p>
      ) : (
        canRequestExtension(task.assignee, userId, extensions) && (
          <ExtensionRequestForm taskId={task.id} currentDueDate={task.dueDate} />
        )
      )}
      {results.length > 0 && (
        <Feed aria-label="延長の申請の結果" className="mt-4 max-w-160">
          {results.map((e) => (
            <FeedItem key={e.id} data-testid="extension-result">
              <FeedBody>{extensionResultLabel(e)}</FeedBody>
            </FeedItem>
          ))}
        </Feed>
      )}
    </section>
  );
}

export function AssigneeHistorySection({ taskId }: { taskId: number }) {
  const changes = listAssigneeChanges(taskId);
  return (
    <section>
      <h2>担当者の履歴</h2>
      {changes.length === 0 ? (
        <p>変更はありません</p>
      ) : (
        <Feed as="ol" aria-label="担当者の履歴" className="max-w-160">
          {changes.map((c) => (
            <FeedItem key={c.id} data-testid="assignee-change">
              <FeedBody>{formatAssigneeChange(c)}</FeedBody>
            </FeedItem>
          ))}
        </Feed>
      )}
    </section>
  );
}

export function TagsSection({ taskId }: { taskId: number }) {
  const tags = listTags(taskId);
  return (
    <section>
      <h2>タグ</h2>
      {tags.length === 0 ? (
        <p>タグはまだありません。</p>
      ) : (
        <ul>
          {tags.map((name) => (
            <li key={name}>
              <span data-testid="tag">{name}</span> <RemoveTagButton taskId={taskId} name={name} />
            </li>
          ))}
        </ul>
      )}
      <TagForm taskId={taskId} suggestions={listTagSuggestions(taskId)} />
    </section>
  );
}
