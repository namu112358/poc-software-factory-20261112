"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
// パスワード変更のフォーム。確認が一致しないときは送信しない。
// ログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";

import {
  PASSWORD_CHANGED_MESSAGE,
  PASSWORD_FAILED_MESSAGE,
  checkPasswordConfirmation,
  passwordErrorMessages,
} from "@/lib/password-form";
import { passwordStrengthText } from "@/lib/password-strength";
import { isSessionExpired } from "@/lib/session-expired";

import { SessionExpiredNotice } from "../../session-expired";

/**
 * afterChangeHref: 変えた後に出す、次の画面へのリンク（仮のパスワードから変えたとき。#523）。
 * 仮のパスワードから変えたら画面を読み込み直し、仮のパスワードの知らせを消す（#566）。リンクは最初に受け取ったものを残す。
 */
export function PasswordForm({ afterChangeHref }: { afterChangeHref?: string } = {}) {
  const router = useRouter();
  const [continueHref] = useState(afterChangeHref);
  const [errors, setErrors] = useState<string[]>([]);
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const strength = passwordStrengthText(newPassword);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("currentPassword") ?? "");
    const newPassword = String(data.get("newPassword") ?? "");
    const mismatch = checkPasswordConfirmation(
      newPassword,
      String(data.get("confirmPassword") ?? ""),
    );
    setDone(false);
    setExpired(false);
    if (mismatch) {
      setErrors([mismatch]);
      return;
    }
    setErrors([]);
    setPending(true);
    try {
      const res = await fetch("/api/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.ok) {
        form.reset();
        setNewPassword("");
        setDone(true);
        if (continueHref) router.refresh();
      } else if (isSessionExpired(res.status)) {
        setExpired(true);
      } else {
        setErrors(passwordErrorMessages(await res.json().catch(() => undefined)));
      }
    } catch {
      setErrors([PASSWORD_FAILED_MESSAGE]);
    } finally {
      setPending(false);
    }
  }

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
    </form>
  );
}
