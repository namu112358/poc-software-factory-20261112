"use client";
// タスクの作成・編集のフォームの上に出す、誤りの一覧。
// ログインが切れていたとき（401）の案内も、同じ一覧の中に出す（#491）。
import { Alert } from "@ds/components/alert/alert";
import { useEffect, useRef, useState, type RefObject } from "react";

import type { FormErrorItem } from "@/lib/form-errors";

import { SessionExpiredNotice } from "../session-expired";

export type TaskFormErrorsState = {
  errors: FormErrorItem[];
  expired: boolean;
  listRef: RefObject<HTMLUListElement | null>;
  /** 誤りの文を出す。 */
  showErrors: (items: FormErrorItem[]) => void;
  /** ログインし直す案内を出す。 */
  showExpired: () => void;
  /** 誤りと案内を消す。 */
  clear: () => void;
};

/** 誤りの一覧の状態を持つ。誤りやログイン切れで断られたら、一覧にフォーカスを移す（読み上げで気づけるように）。 */
export function useTaskFormErrors(): TaskFormErrorsState {
  const [errors, setErrors] = useState<FormErrorItem[]>([]);
  const [expired, setExpired] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (errors.length > 0 || expired) listRef.current?.focus();
  }, [errors, expired]);

  return {
    errors,
    expired,
    listRef,
    showErrors: setErrors,
    showExpired: () => setExpired(true),
    clear: () => {
      setErrors([]);
      setExpired(false);
    },
  };
}

type Props = {
  state: TaskFormErrorsState;
  /** 一覧の data-testid。 */
  listTestId: string;
  /** ログインし直す案内の行の data-testid。 */
  expiredTestId: string;
};

/** 誤りの一覧。誤りもログイン切れも無ければ、何も出さない。 */
export function TaskFormErrors({ state, listTestId, expiredTestId }: Props) {
  const { errors, expired, listRef } = state;
  if (errors.length === 0 && !expired) return null;
  return (
    <Alert variant="err">
      <ul data-testid={listTestId} ref={listRef} tabIndex={-1} className="m-0 pl-5">
        {expired && (
          <li data-testid={expiredTestId}>
            <SessionExpiredNotice />
          </li>
        )}
        {errors.map((e) => (
          <li key={e.message}>{e.message}</li>
        ))}
      </ul>
    </Alert>
  );
}
