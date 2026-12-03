"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Checkbox } from "@ds/components/checkbox/checkbox";
import { InlineSelect } from "@ds/components/inline-select/inline-select";
// タスク一覧で複数のタスクを選び、担当者・ステータスをまとめて変える部品。
// 選択の状態は BulkSelection が持つ。絞り込みが変わったら、一覧の画面が key を変えて作り直す（選択が外れる）。
// ログインが切れていたら（401）、選択と選んだ値を残し、画面を読み直さずに（読み直すとログイン画面へ移る）、ログインし直す案内を出す（#491）。
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import {
  BULK_UNDO_MINUTES,
  canSelectMore,
  canSubmitBulk,
  confirmAndBulkUpdate,
  keepVisible,
  requestBulkUndo,
  toggleSelection,
  type BulkChoice,
} from "@/lib/bulk-select";

import { SessionExpiredNotice } from "../session-expired";
import { StatusOptions, UserOptions, type UserOption } from "./task-fields";

type State = {
  selected: number[];
  toggle: (id: number, checked: boolean) => void;
  clear: () => void;
};

const SelectionContext = createContext<State | null>(null);

function useSelection(): State {
  const state = useContext(SelectionContext);
  if (state === null) throw new Error("BulkSelection の中で使ってください");
  return state;
}

/** 選択の状態を持つ。一覧に見えていないタスクは選択に数えない（読み込み直して消えたタスクを残さない）。 */
export function BulkSelection({
  visibleIds,
  children,
}: {
  visibleIds: number[];
  children: ReactNode;
}) {
  const [raw, setRaw] = useState<number[]>([]);
  const selected = keepVisible(raw, visibleIds);
  const state: State = {
    selected,
    toggle: (id, checked) => setRaw(toggleSelection(selected, id, checked)),
    clear: () => setRaw([]),
  };
  return <SelectionContext.Provider value={state}>{children}</SelectionContext.Provider>;
}

/** 行のチェックボックス。上限まで選んだら、まだ選んでいない行は選べない。 */
export function BulkCheckbox({ id, title }: { id: number; title: string }) {
  const { selected, toggle } = useSelection();
  const checked = selected.includes(id);
  return (
    <Checkbox
      data-testid="bulk-select"
      aria-label={`「${title}」を選ぶ`}
      checked={checked}
      disabled={!canSelectMore(selected, id)}
      onCheckedChange={(next) => toggle(id, next)}
    />
  );
}

type BulkResult = { kind: "done" | "error" | "expired"; message: string };

const NO_CHOICE: BulkChoice = { assignee: "", status: "" };

/** 「元に戻す」を出す変更の番号を持つ。変えてから BULK_UNDO_MINUTES 分で消す。 */
function useUndoOffer() {
  const [undoId, setUndoId] = useState<number>();

  useEffect(() => {
    if (undoId === undefined) return;
    const timer = setTimeout(() => setUndoId(undefined), BULK_UNDO_MINUTES * 60 * 1000);
    return () => clearTimeout(timer);
  }, [undoId]);

  return [undoId, setUndoId] as const;
}

/** まとめて変える・元に戻すを送り、結果の文言と「元に戻す」の出し方を決める。 */
function useBulkUpdate(users: UserOption[]) {
  const router = useRouter();
  const { selected, clear } = useSelection();
  const [choice, setChoice] = useState<BulkChoice>(NO_CHOICE);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<BulkResult>();
  const [undoId, setUndoId] = useUndoOffer();

  async function undo() {
    if (undoId === undefined) return;
    setPending(true);
    const r = await requestBulkUndo(undoId, { fetch: (url, init) => fetch(url, init) });
    setPending(false);
    if (r.status === "expired") {
      // 元に戻すボタンは残す（ログインし直した後に押せるように）。
      setResult({ kind: "expired", message: r.message });
      return;
    }
    setUndoId(undefined);
    setResult({ kind: r.status === "undone" ? "done" : "error", message: r.message });
    router.refresh();
  }

  async function submit() {
    setResult(undefined);
    setUndoId(undefined);
    setPending(true);
    const r = await confirmAndBulkUpdate(selected, choice, users, {
      confirm: (message) => window.confirm(message),
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    if (r.status === "cancelled") return;
    if (r.status === "expired") {
      setResult({ kind: "expired", message: r.message });
      return;
    }
    if (r.status === "updated") {
      clear();
      setChoice(NO_CHOICE);
      setUndoId(r.undo?.id);
    }
    setResult({ kind: r.status === "updated" ? "done" : "error", message: r.message });
    router.refresh();
  }

  return { selected, choice, setChoice, pending, result, undoId, undo, submit };
}

/**
 * 1 件以上選んだときに一覧の上に出る、まとめて変える操作。結果の文言は選択が外れても残す。
 * 変えた直後は「元に戻す」ボタンを出す（変えてから BULK_UNDO_MINUTES 分で消す。期間と本人かどうかは API が判定する）。
 */
export function BulkBar({ users }: { users: UserOption[] }) {
  const bulk = useBulkUpdate(users);
  return (
    <>
      {bulk.selected.length > 0 && (
        <BulkControls
          users={users}
          selected={bulk.selected}
          choice={bulk.choice}
          onChoose={bulk.setChoice}
          pending={bulk.pending}
          onSubmit={bulk.submit}
        />
      )}
      {bulk.result && (
        <BulkResultAlert
          result={bulk.result}
          canUndo={bulk.undoId !== undefined}
          pending={bulk.pending}
          onUndo={bulk.undo}
        />
      )}
    </>
  );
}

type ControlsProps = {
  users: UserOption[];
  selected: number[];
  choice: BulkChoice;
  onChoose: (choice: BulkChoice) => void;
  pending: boolean;
  onSubmit: () => void;
};

/** 選んだ件数と、変える先の担当者・ステータスを選ぶ欄と、「まとめて変更」ボタン。 */
function BulkControls({ users, selected, choice, onChoose, pending, onSubmit }: ControlsProps) {
  return (
    <fieldset
      aria-label="まとめて変更"
      data-testid="bulk-bar"
      className="mx-0 my-2 flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-border bg-surface-soft px-3.5 py-2.5"
    >
      <span data-testid="bulk-count">選んだ {selected.length} 件を</span>
      <label>
        担当者を{" "}
        <InlineSelect
          value={choice.assignee}
          onChange={(e) => onChoose({ ...choice, assignee: e.target.value })}
          data-testid="bulk-assignee"
        >
          <option value="">変えない</option>
          <UserOptions users={users} />
        </InlineSelect>{" "}
        に
      </label>
      <label>
        ステータスを{" "}
        <InlineSelect
          value={choice.status}
          onChange={(e) => onChoose({ ...choice, status: e.target.value })}
          data-testid="bulk-status"
        >
          <option value="">変えない</option>
          <StatusOptions />
        </InlineSelect>{" "}
        に
      </label>
      <Button
        variant="primary"
        size="sm"
        onClick={onSubmit}
        disabled={pending || !canSubmitBulk(selected, choice)}
        data-testid="bulk-submit"
      >
        まとめて変更
      </Button>
    </fieldset>
  );
}

type ResultProps = { result: BulkResult; canUndo: boolean; pending: boolean; onUndo: () => void };

/** 結果の知らせ。完了は role="status"、誤り・ログイン切れは role="alert"（Alert の variant で決まる）。 */
function BulkResultAlert({ result, canUndo, pending, onUndo }: ResultProps) {
  return (
    <Alert
      variant={result.kind === "done" ? "ok" : "err"}
      data-testid="bulk-result"
      className="my-2"
    >
      {result.kind === "expired" ? (
        <>
          {result.message} <SessionExpiredNotice />
        </>
      ) : (
        result.message
      )}
      {canUndo && (
        <>
          {" "}
          <Button size="sm" onClick={onUndo} disabled={pending} data-testid="bulk-undo">
            元に戻す
          </Button>
        </>
      )}
    </Alert>
  );
}
