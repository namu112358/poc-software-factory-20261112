"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
  createConfirm,
} from "@ui-sdk/react/alert-dialog";
import * as React from "react";

import { buttonVariants } from "../../components/button/button";
import { cn } from "../../lib/utils";

/** 確認の中身。問い・起きること・2 つの答えの文言。 */
type ConfirmQuestion = {
  /** 問い。「このタスクを削除しますか？」のように、何をするかを書く。 */
  title: React.ReactNode;
  /** 同意すると何が起きるか。取り消せないときは、そう書く。 */
  description: React.ReactNode;
  /** 同意するボタンの文言。「削除する」のように、することを書く。 */
  confirmLabel: React.ReactNode;
  /** やめるボタンの文言。 */
  cancelLabel?: React.ReactNode;
  /**
   * エージェントが同意するボタンを押す前に、人に尋ねる文（UI SDK の `data-agent-confirm`）。
   * 渡すと、エージェントは人の許しなしに同意できない。人の操作には影響しない。
   */
  agentConfirm?: string;
};

// 暗くする幕の色のトークンが無いので、PoC では文字の色を薄くして代わりにしている（結果の文書に書いた）。
const backdropClass = "fixed inset-0 bg-fg/40";

// ダイアログはブラウザの top layer に出る。UI SDK が、ブラウザの既定の位置・余白・枠・地を消すので、
// 位置（画面の中央。端から 16px は空ける）も見た目も、ここで付ける。
const contentClass =
  "inset-4 m-auto flex h-fit max-w-96 flex-col gap-4 rounded-lg border border-border bg-bg p-4 text-fg shadow-pop";

/** ダイアログの中身。やめるボタンを先に置く（開いたとき、害の少ないほうにフォーカスが入る）。 */
function ConfirmBody({
  title,
  description,
  confirmLabel,
  cancelLabel = "やめる",
  agentConfirm,
}: ConfirmQuestion) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <AlertDialogTitle className="m-0 text-lg font-semibold text-fg">{title}</AlertDialogTitle>
        <AlertDialogDescription className="m-0 text-base text-fg-2">
          {description}
        </AlertDialogDescription>
      </div>
      <div className="flex justify-end gap-2">
        <AlertDialogClose className={buttonVariants({ variant: "secondary" })}>
          {cancelLabel}
        </AlertDialogClose>
        <AlertDialogClose
          value="confirm"
          data-agent-confirm={agentConfirm}
          className={buttonVariants({ variant: "primary" })}
        >
          {confirmLabel}
        </AlertDialogClose>
      </div>
    </>
  );
}

type ConfirmDialogProps = ConfirmQuestion & {
  /** ダイアログを開くボタンの文言。 */
  trigger: React.ReactNode;
  /** 同意したときに呼ばれる。やめる・Esc キーでは呼ばれない。 */
  onConfirm?: () => void;
  /** 開くボタンに足すクラス。 */
  className?: string;
};

/**
 * PoC: 取り消せない操作の前に確かめるダイアログ。UI SDK（`@ui-sdk/react/alert-dialog`）で作った。
 * 開くボタンと組で置く。開いている間は、ダイアログの外を操作できない。
 */
function ConfirmDialog({ trigger, onConfirm, className, ...question }: ConfirmDialogProps) {
  return (
    <AlertDialog
      onOpenChange={(open, details) => {
        if (!open && details.returnValue === "confirm") onConfirm?.();
      }}
    >
      <AlertDialogTrigger className={cn(buttonVariants({ variant: "secondary" }), className)}>
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className={backdropClass} />
      <AlertDialogContent className={contentClass}>
        <ConfirmBody {...question} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

type ConfirmFunction = ReturnType<typeof createConfirm<ConfirmQuestion>>;

/**
 * 処理の途中で確かめるための関数を作る（`window.confirm` の置き換え）。
 * `await confirm({ title, description, confirmLabel })` は、同意なら `true`、やめる・Esc キーなら `false` を返す。
 * 返った関数を、画面に 1 つ置いた `ConfirmHost` に渡す。
 */
function useConfirm(): ConfirmFunction {
  const [confirm] = React.useState(() => createConfirm<ConfirmQuestion>());
  return confirm;
}

/** `useConfirm` の問いを表示する場所。画面に 1 つ置く。一覧の行ごとの確認を、1 つのダイアログで受ける。 */
function ConfirmHost({ confirm }: { confirm: ConfirmFunction }) {
  return (
    <AlertDialog controller={confirm.controller}>
      <AlertDialogBackdrop className={backdropClass} />
      <AlertDialogContent<ConfirmQuestion> className={contentClass}>
        {(state) => (state.payload ? <ConfirmBody {...state.payload} /> : null)}
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { ConfirmDialog, ConfirmHost, useConfirm };
export type { ConfirmQuestion };
