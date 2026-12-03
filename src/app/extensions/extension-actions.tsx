"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";
// 承認待ちの申請の一覧。各行の「承認」「却下」は、確認のダイアログで OK したときだけ送り、結果を一覧の上に出して読み込み直す。
// ボタンは取りまとめる人にだけ出し、自分の申請の行には出さない。
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  canDecideExtension,
  confirmAndDecideExtension,
  type DecidableExtension,
  type ExtensionDecision,
} from "@/lib/extension-actions";

export type PendingExtensionView = DecidableExtension & {
  requesterName: string;
  currentDueDate: string;
  reason: string;
  requestedAt: string; // 表示用に整えた申請日時
  waitDays: number | null; // 48 時間以上待っているときの日数。満たなければ null
};

export function PendingExtensionsTable({
  rows,
  userId,
  isCoordinator,
}: {
  rows: PendingExtensionView[];
  userId: string;
  isCoordinator: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [pendingId, setPendingId] = useState<number>();

  async function decide(row: PendingExtensionView, decision: ExtensionDecision) {
    setPendingId(row.id);
    const result = await confirmAndDecideExtension(row, decision, {
      confirm: (text) => window.confirm(text),
      fetch: (url, init) => fetch(url, init),
    });
    setPendingId(undefined);
    if (result.status === "cancelled") return;
    if (result.status === "decided") {
      setMessage({ text: result.message, error: false });
      router.refresh();
      return;
    }
    setMessage({ text: result.message, error: true });
    if (result.reload) router.refresh();
  }

  return (
    <>
      {message && (
        <Alert
          variant={message.error ? "err" : "ok"}
          data-testid="extensions-message"
          className="mb-4"
        >
          {message.text}
        </Alert>
      )}
      {rows.length === 0 ? (
        <p data-testid="extensions-empty">承認待ちの申請はありません</p>
      ) : (
        <Table aria-label="承認待ちの期限延長">
          <TableHeader>
            <TableRow>
              <TableHead>タスク</TableHead>
              <TableHead>申請者</TableHead>
              <TableHead>今の期限</TableHead>
              <TableHead>希望の期限</TableHead>
              <TableHead>理由</TableHead>
              <TableHead>申請日時</TableHead>
              <TableHead>判断</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.id}
                data-testid="extension-row"
                tone={r.waitDays !== null ? "err" : undefined}
                className={r.waitDays !== null ? "font-semibold" : undefined}
              >
                <TableCell className="align-top">
                  <a href={`/tasks/${r.taskId}`}>{r.taskTitle}</a>
                </TableCell>
                <TableCell className="align-top">{r.requesterName}</TableCell>
                <TableCell className="align-top">{r.currentDueDate}</TableCell>
                <TableCell className="align-top">
                  {r.newDueDate}
                  {r.alreadyExtended && (
                    <div
                      data-testid="extension-already-extended"
                      className="text-sm font-normal text-muted"
                    >
                      期限はすでに希望の期限以降です。承認しても期限は変わりません
                    </div>
                  )}
                </TableCell>
                <TableCell className="align-top">{r.reason}</TableCell>
                <TableCell className="align-top">
                  {r.requestedAt}
                  {r.waitDays !== null && (
                    <div data-testid="long-wait" className="text-err">
                      2 日以上待っています（{r.waitDays} 日待ち）
                    </div>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  {canDecideExtension(r.requester, userId, isCoordinator) ? (
                    <div className="flex flex-wrap gap-2 font-normal">
                      <Button
                        variant="primary"
                        size="sm"
                        data-testid="extension-approve"
                        disabled={pendingId !== undefined}
                        onClick={() => decide(r, "approve")}
                      >
                        承認
                      </Button>
                      <Button
                        size="sm"
                        data-testid="extension-reject"
                        disabled={pendingId !== undefined}
                        onClick={() => decide(r, "reject")}
                      >
                        却下
                      </Button>
                    </div>
                  ) : r.requester === userId ? (
                    <span data-testid="extension-own">自分の申請</span>
                  ) : (
                    <span data-testid="extension-coordinator-only">取りまとめる人が判断します</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
