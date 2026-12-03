"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Textarea } from "@ds/components/textarea/textarea";
// 延長の申請フォーム。送ったあと、サーバー側の表示を読み直す。
// ログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { EXTENSION_NOT_AFTER_MESSAGE, submitExtensionRequest } from "@/lib/task-extension-panel";

import { SessionExpiredNotice } from "../../session-expired";

export function ExtensionRequestForm({
  taskId,
  currentDueDate,
}: {
  taskId: number;
  currentDueDate: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const dateInvalid = error?.includes(EXTENSION_NOT_AFTER_MESSAGE) ?? false;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setError(undefined);
    setExpired(false);
    const result = await submitExtensionRequest(
      taskId,
      {
        newDueDate: String(data.get("newDueDate") ?? ""),
        reason: String(data.get("reason") ?? ""),
      },
      currentDueDate,
      { fetch: (url, init) => fetch(url, init) },
    );
    setPending(false);
    if (result.status === "error") {
      setError(result.message);
      if (result.message.includes(EXTENSION_NOT_AFTER_MESSAGE)) dateRef.current?.focus();
      return;
    }
    if (result.status === "expired") {
      setExpired(true);
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form aria-label="延長の申請" onSubmit={onSubmit} className="flex max-w-120 flex-col gap-4">
      {/* 期限の誤りは、欄の下にも出して欄の説明として読ませる（下の知らせは、すぐ読み上げるために残す）。 */}
      <Input
        label="希望の期限"
        type="date"
        name="newDueDate"
        id="extension-new-due-date"
        ref={dateRef}
        error={dateInvalid ? error : undefined}
      />
      <Textarea label="理由" name="reason" rows={3} />
      {error && (
        <Alert variant="err" id="extension-error">
          {error}
        </Alert>
      )}
      {expired && (
        <Alert variant="err" data-testid="extension-session-expired">
          <SessionExpiredNotice />
        </Alert>
      )}
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        延長を申請する
      </Button>
    </form>
  );
}
