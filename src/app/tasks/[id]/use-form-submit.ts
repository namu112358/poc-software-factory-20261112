"use client";
// タスクの詳細の小さなフォーム（コメント・タグ・期限の延長）で共通の、送信の状態と送り方。
// ログインが切れていたら（401）、誤りの文ではなく、ログインし直す案内を出す（#491）。
import { useState } from "react";

import { readFormFailure, type FormFailure } from "@/lib/session-expired";

/** 送信中か・誤りの文・ログイン切れかを持つ。 */
export function useSubmitState() {
  const [error, setError] = useState<string>();
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState(false);

  /** 誤りの文とログインし直す案内を消す。 */
  function clear() {
    setError(undefined);
    setExpired(false);
  }

  return {
    error,
    expired,
    pending,
    clear,
    /** 送る前に呼ぶ。前の誤りを消し、送信中にする。 */
    begin: () => {
      setPending(true);
      clear();
    },
    /** 送った後に呼ぶ。断られていたら理由を出して false、できていたら true を返す。 */
    finish: (failure: FormFailure | undefined): boolean => {
      setPending(false);
      if (failure === undefined) return true;
      if (failure.expired) setExpired(true);
      else setError(failure.messages.join(" "));
      return false;
    },
  };
}

/**
 * JSON の本文を API へ送る。できたら undefined、断られたらその理由を返す。
 * 応答から理由を読めないとき・通信できなかったときは、fallback を理由にする。
 */
export async function sendJson(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
  fallback: string,
): Promise<FormFailure | undefined> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return undefined;
    return readFormFailure(res.status, await res.json().catch(() => undefined), fallback);
  } catch {
    return { expired: false, messages: [fallback] };
  }
}
