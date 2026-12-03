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
import type { ReactNode } from "react";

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

type DecisionMessage = { text: string; error: boolean };

/** 承認・却下を送り、結果の知らせと、送っている間の行を持つ。決まったら一覧を読み込み直す */
function useExtensionDecision() {
  const router = useRouter();
  const [message, setMessage] = useState<DecisionMessage>();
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

  return { message, busy: pendingId !== undefined, decide };
}

/** 承認・却下の結果の知らせ */
function DecisionAlert({ message }: { message: DecisionMessage }) {
  return (
    <Alert variant={message.error ? "err" : "ok"} data-testid="extensions-message" className="mb-4">
      {message.text}
    </Alert>
  );
}

type Decide = (row: PendingExtensionView, decision: ExtensionDecision) => Promise<void>;

/** 「判断」の欄。判断できる人には承認・却下のボタン、できない人にはその理由を出す */
function DecisionCell({
  row,
  userId,
  isCoordinator,
  busy,
  decide,
}: {
  row: PendingExtensionView;
  userId: string;
  isCoordinator: boolean;
  busy: boolean;
  decide: Decide;
}) {
  if (!canDecideExtension(row.requester, userId, isCoordinator)) {
    return row.requester === userId ? (
      <span data-testid="extension-own">自分の申請</span>
    ) : (
      <span data-testid="extension-coordinator-only">取りまとめる人が判断します</span>
    );
  }
  return (
    <div className="flex flex-wrap gap-2 font-normal">
      <Button
        variant="primary"
        size="sm"
        data-testid="extension-approve"
        disabled={busy}
        onClick={() => decide(row, "approve")}
      >
        承認
      </Button>
      <Button
        size="sm"
        data-testid="extension-reject"
        disabled={busy}
        onClick={() => decide(row, "reject")}
      >
        却下
      </Button>
    </div>
  );
}

/** 承認待ちの申請の 1 行。2 日以上待っている申請は目立たせる */
function PendingExtensionRow({
  row,
  decision,
}: {
  row: PendingExtensionView;
  decision: ReactNode;
}) {
  const longWait = row.waitDays !== null;
  return (
    <TableRow
      data-testid="extension-row"
      tone={longWait ? "err" : undefined}
      className={longWait ? "font-semibold" : undefined}
    >
      <TableCell className="align-top">
        <a href={`/tasks/${row.taskId}`}>{row.taskTitle}</a>
      </TableCell>
      <TableCell className="align-top">{row.requesterName}</TableCell>
      <TableCell className="align-top">{row.currentDueDate}</TableCell>
      <TableCell className="align-top">
        {row.newDueDate}
        {row.alreadyExtended && (
          <div data-testid="extension-already-extended" className="text-sm font-normal text-muted">
            期限はすでに希望の期限以降です。承認しても期限は変わりません
          </div>
        )}
      </TableCell>
      <TableCell className="align-top">{row.reason}</TableCell>
      <TableCell className="align-top">
        {row.requestedAt}
        {longWait && (
          <div data-testid="long-wait" className="text-err">
            2 日以上待っています（{row.waitDays} 日待ち）
          </div>
        )}
      </TableCell>
      <TableCell className="align-top">{decision}</TableCell>
    </TableRow>
  );
}

const PENDING_COLUMNS = ["タスク", "申請者", "今の期限", "希望の期限", "理由", "申請日時", "判断"];

export function PendingExtensionsTable({
  rows,
  userId,
  isCoordinator,
}: {
  rows: PendingExtensionView[];
  userId: string;
  isCoordinator: boolean;
}) {
  const { message, busy, decide } = useExtensionDecision();

  return (
    <>
      {message && <DecisionAlert message={message} />}
      {rows.length === 0 ? (
        <p data-testid="extensions-empty">承認待ちの申請はありません</p>
      ) : (
        <Table aria-label="承認待ちの期限延長">
          <TableHeader>
            <TableRow>
              {PENDING_COLUMNS.map((column) => (
                <TableHead key={column}>{column}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <PendingExtensionRow
                key={r.id}
                row={r}
                decision={
                  <DecisionCell
                    row={r}
                    userId={userId}
                    isCoordinator={isCoordinator}
                    busy={busy}
                    decide={decide}
                  />
                }
              />
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
