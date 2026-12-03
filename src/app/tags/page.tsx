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
import { listTagCounts } from "@/lib/tags";

export const metadata = { title: formatPageTitle("タグ一覧") };

export default async function TagsPage() {
  await requireUser();
  const tags = listTagCounts();

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>タグ一覧</h1>
      {tags.length === 0 ? (
        <p data-testid="tags-empty">タグはまだありません。</p>
      ) : (
        <Table aria-label="タグ一覧" className="max-w-120">
          <TableHeader>
            <TableRow>
              <TableHead>タグ</TableHead>
              <TableHead align="right">タスク数</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tags.map((t) => (
              <TableRow key={t.name} data-testid="tag-row">
                <TableCell>
                  <a href={`/tasks?tag=${encodeURIComponent(t.name)}`}>{t.name}</a>
                </TableCell>
                <TableCell align="right" data-testid="tag-count">
                  {t.count}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </main>
  );
}
