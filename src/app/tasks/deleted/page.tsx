import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";
import { RESTORE_DAYS } from "@/lib/task-dates";
import { formatJstDateTime } from "@/lib/task-format";
import { listDeletedTasks } from "@/lib/task-store";

import { RestoreTaskButton } from "./restore";

export const metadata = { title: formatPageTitle("削除したタスク") };

export default async function DeletedTasksPage() {
  const user = await requireUser();
  const rows = listDeletedTasks();

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>削除したタスク</h1>
      <p>
        削除してから {RESTORE_DAYS}{" "}
        日のあいだは、担当者が元に戻せます。元に戻すと、コメント・タグ・延長の申請・担当者の履歴も元どおりに見えます。
      </p>
      {rows.length === 0 ? (
        <p>元に戻せる削除したタスクはありません。</p>
      ) : (
        <Table aria-label="削除したタスク">
          <TableHeader>
            <TableRow>
              <TableHead>題名</TableHead>
              <TableHead>担当者</TableHead>
              <TableHead>削除した人</TableHead>
              <TableHead>削除した日時</TableHead>
              <TableHead>元に戻せる期限</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-testid="deleted-task-row">
                <TableCell>{r.title}</TableCell>
                <TableCell>{r.assigneeName}</TableCell>
                <TableCell>{r.deletedByName}</TableCell>
                <TableCell>{formatJstDateTime(r.deletedAt)}</TableCell>
                <TableCell>{formatJstDateTime(r.restoreDeadline)} まで</TableCell>
                <TableCell>
                  {r.assignee !== "" && r.assignee === user.id ? (
                    <RestoreTaskButton taskId={r.id} title={r.title} />
                  ) : (
                    <span className="text-muted">担当者だけが元に戻せます</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  );
}
