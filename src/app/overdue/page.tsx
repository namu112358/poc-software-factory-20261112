import { Badge } from "@ds/components/badge/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import { listOverdueTasks } from "@/lib/overdue";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";

export const metadata = { title: formatPageTitle("期限切れのタスク") };

export default async function OverduePage() {
  await requireUser();
  const rows = listOverdueTasks();

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>期限切れのタスク</h1>
      {rows.length === 0 ? (
        <p>期限を過ぎたタスクはありません。</p>
      ) : (
        <Table aria-label="期限切れのタスク">
          <TableHeader>
            <TableRow>
              <TableHead>題名</TableHead>
              <TableHead>担当者</TableHead>
              <TableHead>期限</TableHead>
              <TableHead>超過</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-testid="overdue-row">
                <TableCell>
                  <a href={`/tasks/${r.id}`}>{r.title}</a>
                </TableCell>
                <TableCell>{r.assigneeName}</TableCell>
                <TableCell className="tabular-nums">{r.dueDate}</TableCell>
                <TableCell>
                  <Badge variant="err">{r.label}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  );
}
