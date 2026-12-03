"use client";
import { Button } from "@ds/components/button/button";
// メンバーの一覧の「ログインを停止」「ログインを再開」ボタン（#522）。停止は確かめてから行う。切り替えられたら画面を読み込み直す。
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  setMemberSuspended,
  suspendConfirmMessage,
  suspendedNotice,
  memberTasksHref,
} from "@/lib/member-suspension";

/** 停止できたことと、その人に残っている未完了のタスクの知らせ */
function SuspendedNotice({
  memberId,
  name,
  openTaskCount,
}: {
  memberId: string;
  name: string;
  openTaskCount: number;
}) {
  return (
    <output data-testid="member-suspended-notice">
      {" "}
      {suspendedNotice(name, openTaskCount)}
      {openTaskCount > 0 && (
        <>
          {" "}
          <a href={memberTasksHref(memberId)} data-testid="member-suspended-tasks-link">
            {name} さんのタスクを見る
          </a>
        </>
      )}
    </output>
  );
}

export function SuspensionButton({
  memberId,
  name,
  suspended,
}: {
  memberId: string;
  name: string;
  suspended: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [openTaskCount, setOpenTaskCount] = useState<number>();

  async function onClick() {
    if (!suspended && !window.confirm(suspendConfirmMessage(name))) return;
    setError(undefined);
    setOpenTaskCount(undefined);
    setPending(true);
    const result = await setMemberSuspended(memberId, !suspended, {
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    if (result.status === "error") setError(result.message);
    else {
      if (!suspended && result.openTaskCount !== undefined) setOpenTaskCount(result.openTaskCount);
      router.refresh();
    }
  }

  return (
    <>
      <Button size="sm" onClick={onClick} disabled={pending} data-testid="member-suspension-toggle">
        {suspended ? "ログインを再開" : "ログインを停止"}
      </Button>
      {error && (
        <span role="alert" className="text-err">
          {" "}
          {error}
        </span>
      )}
      {openTaskCount !== undefined && (
        <SuspendedNotice memberId={memberId} name={name} openTaskCount={openTaskCount} />
      )}
    </>
  );
}
