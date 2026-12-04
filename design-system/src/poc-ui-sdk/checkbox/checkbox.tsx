"use client";

import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import * as React from "react";

import { Label } from "../../components/label/label";
import { cn } from "../../lib/utils";

/** UI SDK は className に関数も受けるが、`cn` でまとめるため文字列だけにする。 */
type CheckboxProps = Omit<
  React.ComponentProps<typeof CheckboxPrimitive>,
  "className" | "render" | "children"
> & {
  className?: string;
};

/**
 * PoC: `components/checkbox` と同じ箱を、UI SDK（`@ui-sdk/react/checkbox`）で作ったもの。
 * UI SDK は「一部だけ」を `checked="indeterminate"` でそのまま受けるので、Base UI 版にあった
 * 値の振り分けと、部品の中の状態（`useState`）が要らない。
 * 見た目は UI SDK が付ける `data-checked`・`data-indeterminate` で切り替える。
 */
function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive
      className={cn(
        "peer relative inline-flex size-4 shrink-0 cursor-pointer touch-manipulation items-center justify-center border border-border-strong bg-bg text-brand-fg",
        // 狭い画面（指で押す）では、見た目は 16px のまま、押せる範囲だけを 44px 以上に広げる。
        "max-sm:after:absolute max-sm:after:-inset-4",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        "data-checked:border-brand data-checked:bg-brand",
        "data-indeterminate:border-brand data-indeterminate:bg-brand",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxIndicator className="group flex items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-3 group-data-indeterminate:hidden"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="hidden size-3 group-data-indeterminate:block"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M4 8h8" />
        </svg>
      </CheckboxIndicator>
    </CheckboxPrimitive>
  );
}

type CheckboxFieldProps = CheckboxProps & {
  /** 箱の名前。箱の右に出し、押しても切り替わる。必ず渡す。 */
  label: React.ReactNode;
};

/** 箱と名前（Label）の組。`id` を渡さなければ、箱ごとに別の `id` を付けて名前と結び付ける。 */
function CheckboxField({ label, id, disabled, className, ...props }: CheckboxFieldProps) {
  const autoId = React.useId();
  const boxId = id ?? autoId;
  return (
    <span data-slot="checkbox-field" className="inline-flex min-h-6 items-center gap-1.5">
      <Checkbox id={boxId} disabled={disabled} className={className} {...props} />
      <Label htmlFor={boxId} disabled={disabled} className="min-h-6 font-normal text-fg">
        {label}
      </Label>
    </span>
  );
}

export { Checkbox, CheckboxField };
