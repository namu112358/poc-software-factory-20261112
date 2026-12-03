import { Badge } from "@ds/components/badge/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import {
  countLongWaiting,
  extensionStatusLabel,
  formatExtensionRequestedAt,
  longWaitDays,
  listMyExtensions,
  listPendingExtensions,
  type ExtensionStatus,
} from "@/lib/extensions";
import { formatPageTitle } from "@/lib/page-title";

/** 申請の結果の札の色。文言（承認待ち・承認・却下）でも種類が分かる。 */
const STATUS_BADGE: Record<ExtensionStatus, "neutral" | "ok" | "err"> = {
  pending: "neutral",
  approved: "ok",
  rejected: "err",
};
import { requireUser } from "@/lib/session";
import { isCoordinator } from "@/lib/users";

import { PendingExtensionsTable } from "./extension-actions";

export const metadata = { title: formatPageTitle("承認待ちの期限延長") };

export default async function ExtensionsPage() {
  const user = await requireUser();
  const now = new Date();
  const pending = listPendingExtensions();
  const longWaiting = countLongWaiting(
    pending.map((r) => r.createdAt),
    now,
  );
  const rows = pending.map((r) => ({
    id: r.id,
    taskId: r.taskId,
    taskTitle: r.taskTitle,
    requester: r.requester,
    requesterName: r.requesterName,
    currentDueDate: r.currentDueDate,
    newDueDate: r.newDueDate,
    alreadyExtended: r.alreadyExtended,
    reason: r.reason,
    requestedAt: formatExtensionRequestedAt(r.createdAt),
    waitDays: longWaitDays(r.createdAt, now),
  }));

  const mine = listMyExtensions(user.id);

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>承認待ちの期限延長</h1>
      {longWaiting > 0 && (
        <p data-testid="long-waiting-count" className="font-semibold text-err">
          2 日以上待っている申請: {longWaiting} 件
        </p>
      )}
      <PendingExtensionsTable rows={rows} userId={user.id} isCoordinator={isCoordinator(user.id)} />
      <h2>自分が出した申請（直近 30 日）</h2>
      {mine.length === 0 ? (
        <p data-testid="my-extensions-empty">出した申請はありません</p>
      ) : (
        <Table aria-label="自分が出した申請（直近 30 日）">
          <TableHeader>
            <TableRow>
              <TableHead>タスク</TableHead>
              <TableHead>希望の期限</TableHead>
              <TableHead>申請日時</TableHead>
              <TableHead>結果</TableHead>
              <TableHead>判断した人</TableHead>
              <TableHead>判断した日時</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mine.map((r) => (
              <TableRow key={r.id} data-testid="my-extension-row">
                <TableCell>
                  <a href={`/tasks/${r.taskId}`}>{r.taskTitle}</a>
                </TableCell>
                <TableCell>{r.newDueDate}</TableCell>
                <TableCell>{formatExtensionRequestedAt(r.createdAt)}</TableCell>
                <TableCell data-testid="my-extension-status">
                  <Badge variant={STATUS_BADGE[r.status]}>{extensionStatusLabel(r.status)}</Badge>
                </TableCell>
                <TableCell>{r.status === "pending" ? "—" : (r.decidedByName ?? "不明")}</TableCell>
                <TableCell>
                  {r.status === "pending"
                    ? "—"
                    : r.decidedAt
                      ? formatExtensionRequestedAt(r.decidedAt)
                      : "不明"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  );
}
