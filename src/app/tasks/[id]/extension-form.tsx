"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { Textarea } from "@ds/components/textarea/textarea";
// 延長の申請フォーム。送ったあと、サーバー側の表示を読み直す。
// ログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useRef, type SubmitEvent } from "react";

import { formText } from "@/lib/form-text";
import type { FormFailure } from "@/lib/session-expired";
import {
  EXTENSION_NOT_AFTER_MESSAGE,
  submitExtensionRequest,
  type SubmitExtensionResult,
} from "@/lib/task-extension-panel";

import { SessionExpiredNotice } from "../../session-expired";
import { useSubmitState } from "./use-form-submit";

/** 申請の結果を、フォームに出す断りの理由にする。申請できていたら undefined。 */
function extensionFailure(result: SubmitExtensionResult): FormFailure | undefined {
  if (result.status === "expired") return { expired: true };
  if (result.status === "error") return { expired: false, messages: [result.message] };
  return undefined;
}

type Props = { taskId: number; currentDueDate: string };

/** 延長の申請を送り、結果を表示に反映する。期限の誤りで断られたら、期限の欄にフォーカスを戻す。 */
function useExtensionRequest({ taskId, currentDueDate }: Props) {
  const router = useRouter();
  const state = useSubmitState();
  const dateRef = useRef<HTMLInputElement>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    state.begin();
    const result = await submitExtensionRequest(
      taskId,
      { newDueDate: formText(data, "newDueDate"), reason: formText(data, "reason") },
      currentDueDate,
      { fetch: (url, init) => fetch(url, init) },
    );
    if (state.finish(extensionFailure(result))) {
      form.reset();
      router.refresh();
    } else if (result.status === "error" && isDueDateError(result.message)) {
      dateRef.current?.focus();
    }
  }

  return { ...state, dateRef, onSubmit };
}

/** 断りの理由が、希望の期限の誤りか。 */
function isDueDateError(message: string): boolean {
  return message.includes(EXTENSION_NOT_AFTER_MESSAGE);
}

export function ExtensionRequestForm(props: Props) {
  const { error, expired, pending, dateRef, onSubmit } = useExtensionRequest(props);
  const dateInvalid = error !== undefined && isDueDateError(error);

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
