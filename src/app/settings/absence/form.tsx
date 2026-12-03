"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
// 自分の休みの期間を登録・取り消すフォーム。結果は画面を読み込み直して出す。
// ログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import type { Absence } from "@/lib/absence";
import { formText } from "@/lib/form-text";
import { readFormFailure } from "@/lib/session-expired";

import { SessionExpiredNotice } from "../../session-expired";

const FAILED_MESSAGE = "保存できませんでした。時間をおいてもう一度試してください";

/** 送った結果（できた・ログイン切れ・誤り） */
type SendOutcome =
  | { status: "done" }
  | { status: "expired" }
  | { status: "error"; messages: string[] };

/** 休みの登録・取り消しを送り、結果を返す */
async function requestAbsence(init: RequestInit): Promise<SendOutcome> {
  try {
    const res = await fetch("/api/absence", init);
    if (res.ok) return { status: "done" };
    const failure = readFormFailure(
      res.status,
      await res.json().catch(() => undefined),
      FAILED_MESSAGE,
    );
    return failure.expired
      ? { status: "expired" }
      : { status: "error", messages: failure.messages };
  } catch {
    return { status: "error", messages: [FAILED_MESSAGE] };
  }
}

/** 休みの登録・取り消しの送信と、その結果の知らせを持つ。できたら画面を読み込み直す */
function useAbsenceRequest() {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [expired, setExpired] = useState(false);
  const [message, setMessage] = useState<string>();
  const [pending, setPending] = useState(false);

  async function send(init: RequestInit, done: string) {
    setErrors([]);
    setExpired(false);
    setMessage(undefined);
    setPending(true);
    const outcome = await requestAbsence(init);
    if (outcome.status === "expired") setExpired(true);
    else if (outcome.status === "error") setErrors(outcome.messages);
    else {
      setMessage(done);
      router.refresh();
    }
    setPending(false);
  }

  /** フォームの開始日・終了日で、休みを登録する */
  function register(data: FormData) {
    const body = { startDate: formText(data, "startDate"), endDate: formText(data, "endDate") };
    void send(
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      "休みを登録しました",
    );
  }

  /** 登録中の休みを取り消す */
  function cancel() {
    void send({ method: "DELETE" }, "休みの登録を取り消しました");
  }

  return { errors, expired, message, pending, register, cancel };
}

/** 送信の結果の知らせ（できた・ログインが切れた・誤り） */
function AbsenceResult({
  message,
  expired,
  errors,
}: {
  message: string | undefined;
  expired: boolean;
  errors: string[];
}) {
  return (
    <div className="mt-4 flex max-w-80 flex-col gap-2">
      {message && <Alert variant="ok">{message}</Alert>}
      {expired && (
        <Alert variant="err" data-testid="absence-session-expired">
          <SessionExpiredNotice />
        </Alert>
      )}
      {errors.map((e) => (
        <Alert key={e} variant="err">
          {e}
        </Alert>
      ))}
    </div>
  );
}

/** 登録中の休みの表示 */
function currentAbsenceText(absence: Absence | null, onLeave: boolean): string {
  if (!absence) return "登録中の休みはありません";
  return `登録中の休み: ${absence.startDate} 〜 ${absence.endDate}${onLeave ? "（今日は休み中）" : ""}`;
}

export function AbsenceForm({ absence, onLeave }: { absence: Absence | null; onLeave: boolean }) {
  const { errors, expired, message, pending, register, cancel } = useAbsenceRequest();

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    register(new FormData(event.currentTarget));
  }

  return (
    <>
      <p data-testid="absence-current">{currentAbsenceText(absence, onLeave)}</p>
      <form
        onSubmit={onSubmit}
        aria-label="休みの登録"
        noValidate
        className="flex max-w-80 flex-col gap-4"
      >
        <Input
          label="開始日"
          name="startDate"
          type="date"
          required
          defaultValue={absence?.startDate}
          key={`start-${absence?.startDate ?? "none"}`}
        />
        <Input
          label="終了日"
          name="endDate"
          type="date"
          required
          defaultValue={absence?.endDate}
          key={`end-${absence?.endDate ?? "none"}`}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={pending}>
            登録
          </Button>
          {absence && (
            <Button disabled={pending} onClick={cancel}>
              登録を取り消す
            </Button>
          )}
        </div>
      </form>
      <AbsenceResult message={message} expired={expired} errors={errors} />
    </>
  );
}
