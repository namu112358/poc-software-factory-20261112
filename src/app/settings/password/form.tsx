"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
// パスワード変更のフォーム。確認が一致しないときは送信しない。
// ログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { formText } from "@/lib/form-text";
import {
  PASSWORD_CHANGED_MESSAGE,
  PASSWORD_FAILED_MESSAGE,
  checkPasswordConfirmation,
  passwordErrorMessages,
} from "@/lib/password-form";
import { passwordStrengthText } from "@/lib/password-strength";
import { isSessionExpired } from "@/lib/session-expired";

import { SessionExpiredNotice } from "../../session-expired";

type ChangeOutcome =
  | { status: "changed" }
  | { status: "expired" }
  | { status: "error"; messages: string[] };

/** パスワードの変更を送り、結果（変えた・ログイン切れ・誤り）を返す */
async function requestPasswordChange(
  currentPassword: string,
  newPassword: string,
): Promise<ChangeOutcome> {
  try {
    const res = await fetch("/api/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (res.ok) return { status: "changed" };
    if (isSessionExpired(res.status)) return { status: "expired" };
    return {
      status: "error",
      messages: passwordErrorMessages(await res.json().catch(() => undefined)),
    };
  } catch {
    return { status: "error", messages: [PASSWORD_FAILED_MESSAGE] };
  }
}

/**
 * パスワード変更の送信と、その結果を持つ。確認が一致しないときは送らない。
 * 変えたら欄を空にし、refreshAfterChange のときは画面を読み込み直す。
 */
function usePasswordChange(refreshAfterChange: boolean) {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitted = formText(data, "newPassword");
    const mismatch = checkPasswordConfirmation(submitted, formText(data, "confirmPassword"));
    setDone(false);
    setExpired(false);
    if (mismatch) {
      setErrors([mismatch]);
      return;
    }
    setErrors([]);
    setPending(true);
    const outcome = await requestPasswordChange(formText(data, "currentPassword"), submitted);
    if (outcome.status === "changed") {
      form.reset();
      setNewPassword("");
      setDone(true);
      if (refreshAfterChange) router.refresh();
    } else if (outcome.status === "expired") {
      setExpired(true);
    } else {
      setErrors(outcome.messages);
    }
    setPending(false);
  }

  return { errors, expired, done, pending, newPassword, setNewPassword, onSubmit };
}

/** 送信の結果の知らせ（変えた・ログインが切れた・誤り） */
function PasswordChangeResult({
  done,
  expired,
  errors,
  continueHref,
}: {
  done: boolean;
  expired: boolean;
  errors: string[];
  continueHref: string | undefined;
}) {
  return (
    <>
      {done && (
        <Alert variant="ok">
          {PASSWORD_CHANGED_MESSAGE}
          {continueHref && (
            <>
              {" "}
              <a href={continueHref} data-testid="password-continue">
                タスク一覧へ進む
              </a>
            </>
          )}
        </Alert>
      )}
      {expired && (
        <Alert variant="err" data-testid="password-session-expired">
          <SessionExpiredNotice />
        </Alert>
      )}
      {errors.map((message) => (
        <Alert key={message} variant="err">
          {message}
        </Alert>
      ))}
    </>
  );
}

/**
 * afterChangeHref: 変えた後に出す、次の画面へのリンク（仮のパスワードから変えたとき。#523）。
 * 仮のパスワードから変えたら画面を読み込み直し、仮のパスワードの知らせを消す（#566）。リンクは最初に受け取ったものを残す。
 */
export function PasswordForm({ afterChangeHref }: { afterChangeHref?: string } = {}) {
  const [continueHref] = useState(afterChangeHref);
  const { errors, expired, done, pending, newPassword, setNewPassword, onSubmit } =
    usePasswordChange(Boolean(continueHref));
  const strength = passwordStrengthText(newPassword);

  return (
    <form onSubmit={onSubmit} aria-label="パスワード変更" className="flex max-w-80 flex-col gap-4">
      <Input
        label="今のパスワード"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
      />
      <Input
        label="新しいパスワード"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        required
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        description={strength ? <span data-testid="password-strength">{strength}</span> : undefined}
      />
      <Input
        label="新しいパスワード（確認）"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
      />
      <Button type="submit" variant="primary" disabled={pending} className="self-start">
        変更
      </Button>
      <PasswordChangeResult
        done={done}
        expired={expired}
        errors={errors}
        continueHref={continueHref}
      />
    </form>
  );
}
