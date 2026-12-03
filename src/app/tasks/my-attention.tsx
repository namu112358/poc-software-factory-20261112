// タスク一覧の上に出す、「新しく担当になったタスク」と「あなたの対応が必要なもの」。
import { Badge } from "@ds/components/badge/badge";
import Link from "next/link";

import {
  NEWLY_ASSIGNED_HEADING,
  listNewlyAssignedTasks,
  newlyAssignedNames,
} from "@/lib/assignee-history";
import type { PendingExtensionRow } from "@/lib/extensions";
import { memberTasksHref } from "@/lib/member-suspension";
import {
  NOTHING_TO_DO_TEXT,
  countMyDueTasks,
  limitItems,
  listExtensionsAwaitingMe,
  listMyDueTasks,
  listSuspendedBacklog,
  myDueTasksHref,
  type MyTaskRow,
  type SuspendedBacklogRow,
} from "@/lib/my-attention";
import { getCurrentLoginWindow } from "@/lib/session";
import { formatJstDateTime } from "@/lib/task-format";

/** 前のログインから今のログインまでに、担当になったタスク。無ければ、何も出さない。 */
export async function NewlyAssignedSection({ userId }: { userId: string }) {
  const loginWindow = await getCurrentLoginWindow();
  const newlyAssigned = listNewlyAssignedTasks(
    userId,
    loginWindow?.previousLoginAt,
    loginWindow?.loginAt,
  );
  if (newlyAssigned.length === 0) return null;
  return (
    <section aria-labelledby="newly-assigned-heading" data-testid="newly-assigned">
      <h2 id="newly-assigned-heading">{NEWLY_ASSIGNED_HEADING(newlyAssigned.length)}</h2>
      <ul>
        {newlyAssigned.map((n) => {
          const names = newlyAssignedNames(n);
          return (
            <li key={n.taskId} data-testid="newly-assigned-task">
              <a href={`/tasks/${n.taskId}`}>{n.title}</a>（前の担当者: {names.from}、替えた人:{" "}
              {names.by}、{formatJstDateTime(n.changedAt)}）
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 自分が対応するもの（期限の近い担当のタスク・停止したメンバーの残り・承認待ちの延長）。 */
export function MyAttentionSection({ userId, today }: { userId: string; today: string }) {
  const myTasks = listMyDueTasks(userId, undefined, today);
  const myExtensions = listExtensionsAwaitingMe(userId);
  const suspendedBacklog = listSuspendedBacklog(userId);
  const nothingToDo =
    myTasks.length === 0 && myExtensions.length === 0 && suspendedBacklog.length === 0;
  return (
    <section aria-labelledby="my-attention-heading" data-testid="my-attention">
      <h2 id="my-attention-heading">あなたの対応が必要なもの</h2>
      {nothingToDo && <p data-testid="my-attention-empty">{NOTHING_TO_DO_TEXT}</p>}
      {myTasks.length > 0 && <MyDueTasks tasks={myTasks} moreHref={myDueTasksHref(userId)} />}
      {suspendedBacklog.length > 0 && <SuspendedBacklog rows={suspendedBacklog} />}
      {myExtensions.length > 0 && <ExtensionsAwaitingMe extensions={myExtensions} />}
    </section>
  );
}

/** 担当のタスクのうち、期限切れ・期限間近のもの。多いときは先頭だけを出し、残りは一覧へのリンクにする。 */
function MyDueTasks({ tasks, moreHref }: { tasks: MyTaskRow[]; moreHref: string }) {
  const view = limitItems(tasks);
  const counts = countMyDueTasks(tasks);
  return (
    <>
      <h3>担当のタスク（期限切れ・期限間近）</h3>
      <p data-testid="my-task-total">
        全部で {tasks.length} 件（期限切れ {counts.overdue} 件・期限間近 {counts.dueSoon} 件）
      </p>
      <ul>
        {view.shown.map((t) => (
          <li key={t.id} data-testid="my-task">
            <Badge variant={t.kind === "overdue" ? "err" : "warn"}>
              {t.kind === "overdue" ? "期限切れ" : "期限間近"}
            </Badge>{" "}
            <a href={`/tasks/${t.id}`}>{t.title}</a>（期限 {t.dueDate}）
          </li>
        ))}
      </ul>
      {view.hidden > 0 && (
        <p>
          <a href={moreHref} data-testid="my-task-more">
            ほか {view.hidden} 件
          </a>
        </p>
      )}
    </>
  );
}

/** ログインを停止したメンバーが担当のまま残している、未完了のタスクの件数。 */
function SuspendedBacklog({ rows }: { rows: SuspendedBacklogRow[] }) {
  return (
    <>
      <h3>ログインを停止したメンバーの担当のタスク</h3>
      <ul>
        {rows.map((b) => (
          <li key={b.id} data-testid="suspended-backlog">
            <a href={memberTasksHref(b.id)}>{b.name}さん</a>が担当のまま、未完了のタスクが {b.count}{" "}
            件残っています
          </li>
        ))}
      </ul>
    </>
  );
}

/** 自分の承認を待っている、期限の延長の申請。 */
function ExtensionsAwaitingMe({ extensions }: { extensions: PendingExtensionRow[] }) {
  const view = limitItems(extensions);
  return (
    <>
      <h3>承認待ちの期限延長</h3>
      <p data-testid="my-extension-total">全部で {extensions.length} 件</p>
      <ul>
        {view.shown.map((e) => (
          <li key={e.id} data-testid="my-extension">
            <Link href="/extensions">{e.taskTitle}</Link>（{e.requesterName}さんの申請:{" "}
            {e.currentDueDate} → {e.newDueDate}）
          </li>
        ))}
      </ul>
      {view.hidden > 0 && (
        <p>
          <Link href="/extensions" data-testid="my-extension-more">
            ほか {view.hidden} 件
          </Link>
        </p>
      )}
    </>
  );
}
