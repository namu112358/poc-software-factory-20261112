import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import { listBoard } from "@/lib/board";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";
import { VISIBLE_TASK_LIMIT, boardMoreHref, splitVisible } from "@/lib/task-overflow";

export const metadata = { title: formatPageTitle("ステータス別のタスク") };

export default async function BoardPage() {
  await requireUser();
  const rows = listBoard();

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>ステータス別のタスク</h1>
      <Table aria-label="ステータス別のタスク">
        <TableHeader>
          <TableRow>
            <TableHead>ステータス</TableHead>
            <TableHead align="right">件数</TableHead>
            <TableHead>タスク</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const { shown, hiddenCount } = splitVisible(row.tasks, VISIBLE_TASK_LIMIT);
            return (
              <TableRow key={row.status} data-testid="board-row" className="align-top">
                <TableCell>{row.label}</TableCell>
                <TableCell align="right" data-testid="board-count">
                  {row.count}
                </TableCell>
                <TableCell>
                  {row.tasks.length === 0 ? (
                    "なし"
                  ) : (
                    <ul className="m-0 pl-5">
                      {shown.map((t) => (
                        <li key={t.id}>
                          <a href={`/tasks/${t.id}`} title={t.title}>
                            {t.shortTitle}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {hiddenCount > 0 && (
                    <a href={boardMoreHref(row.status)} data-testid="board-more">
                      ほか {hiddenCount} 件
                    </a>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </main>
  );
}
