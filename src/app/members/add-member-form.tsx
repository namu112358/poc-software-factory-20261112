"use client";
import { Alert, AlertDescription } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
// メンバーの一覧の「メンバーを加える」フォーム（#523）。取りまとめる人にだけ出す。
// 作ったら、仮のパスワードをこの場で 1 回だけ見せ、一覧を読み込み直す（仮のパスワードは画面を離れると二度と出ない）。
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { formText } from "@/lib/form-text";
import { TEMPORARY_PASSWORD_SHOWN_ONCE, addMember } from "@/lib/member-create";

type Created = { id: string; name: string; temporaryPassword: string };

/** メンバーを加える送信と、その結果（誤り・作ったアカウント）を持つ。作れたら欄を空にし、一覧を読み込み直す */
function useAddMember() {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [created, setCreated] = useState<Created>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setErrors([]);
    setCreated(undefined);
    setPending(true);
    const result = await addMember(formText(data, "userId"), formText(data, "name"), {
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    if (result.status === "error") {
      setErrors(result.messages);
      return;
    }
    form.reset();
    setCreated({ ...result.user, temporaryPassword: result.temporaryPassword });
    router.refresh();
  }

  return { errors, created, pending, onSubmit };
}

/** 送信の結果。誤りの一覧か、作ったアカウントと仮のパスワード（1 回だけ見せる） */
function AddMemberResult({ errors, created }: { errors: string[]; created: Created | undefined }) {
  return (
    <div className="mt-4 flex max-w-120 flex-col gap-2">
      {errors.map((message) => (
        <Alert key={message} variant="err">
          {message}
        </Alert>
      ))}
      {created && (
        <Alert variant="ok" data-testid="add-member-created">
          <AlertDescription>
            <p>
              {created.name} さん（{created.id}）のアカウントを作りました。仮のパスワード:{" "}
              <code data-testid="temporary-password">{created.temporaryPassword}</code>
            </p>
            <p>{TEMPORARY_PASSWORD_SHOWN_ONCE}</p>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

export function AddMemberForm() {
  const { errors, created, pending, onSubmit } = useAddMember();

  return (
    <section aria-labelledby="add-member-heading">
      <h2 id="add-member-heading">メンバーを加える</h2>
      <form
        onSubmit={onSubmit}
        aria-label="メンバーを加える"
        className="flex max-w-120 flex-col gap-4"
      >
        <Input
          label="ID"
          name="userId"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          description="英小文字・数字・「-」・「_」で 3〜32 文字。先頭は英小文字。ログインに使います。"
        />
        <Input label="名前" name="name" required autoComplete="off" description="50 文字まで。" />
        <Button
          type="submit"
          variant="primary"
          disabled={pending}
          data-testid="add-member-submit"
          className="self-start"
        >
          {pending ? "作成中…" : "アカウントを作る"}
        </Button>
      </form>
      <AddMemberResult errors={errors} created={created} />
    </section>
  );
}
