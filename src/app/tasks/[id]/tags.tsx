"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
// タグの追加フォームと外すボタン。操作のあと、サーバー側の一覧を読み直す。
// 追加でログインが切れていたら（401）、入力を残したまま、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { readFormFailure } from "@/lib/session-expired";
import { TAG_MAX_LENGTH, formatTagLimitHint } from "@/lib/tag-limits";

import { SessionExpiredNotice } from "../../session-expired";

export function TagForm({ taskId, suggestions = [] }: { taskId: number; suggestions?: string[] }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get("name");
    setPending(true);
    setError(undefined);
    setExpired(false);
    try {
      const res = await fetch(`/api/tasks/${taskId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const failure = readFormFailure(
          res.status,
          await res.json().catch(() => undefined),
          "タグを追加できませんでした。",
        );
        if (failure.expired) setExpired(true);
        else setError(failure.messages.join(" "));
        return;
      }
      form.reset();
      router.refresh();
    } catch {
      setError("タグを追加できませんでした。");
    } finally {
      setPending(false);
    }
  }

  return (
    <form aria-label="タグの追加" onSubmit={onSubmit} className="mt-4 flex max-w-80 flex-col gap-2">
      <Input
        name="name"
        label="タグの名前"
        id={`tag-name-${taskId}`}
        maxLength={TAG_MAX_LENGTH}
        list={`tag-suggestions-${taskId}`}
        description={formatTagLimitHint()}
      />
      <datalist id={`tag-suggestions-${taskId}`}>
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {error && <Alert variant="err">{error}</Alert>}
      {expired && (
        <Alert variant="err" data-testid="tag-session-expired">
          <SessionExpiredNotice />
        </Alert>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        追加する
      </Button>
    </form>
  );
}

export function RemoveTagButton({ taskId, name }: { taskId: number; name: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();

  async function onClick() {
    setError(undefined);
    try {
      const res = await fetch(`/api/tasks/${taskId}/tags/${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("タグを外せませんでした。");
        return;
      }
      router.refresh();
    } catch {
      setError("タグを外せませんでした。");
    }
  }

  return (
    <>
      <Button size="sm" variant="quiet" aria-label={`タグ「${name}」を外す`} onClick={onClick}>
        外す
      </Button>
      {error && (
        <span role="alert" className="text-err">
          {" "}
          {error}
        </span>
      )}
    </>
  );
}
