"use client";

import {
  Combobox as ComboboxPrimitive,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
} from "@ui-sdk/react/combobox";
import * as React from "react";

import { Label } from "../../components/label/label";
import { cn } from "../../lib/utils";

/** 候補の 1 件。`value` は選んだときに返る値、`label` は画面に出て、絞り込みの対象になる文言。 */
type ComboboxOption = {
  value: string;
  label: string;
};

type ComboboxProps = {
  /** 欄の名前。短い名詞で書く。目に見えるラベルとして出し、欄の読み上げの名前になる。必ず渡す。 */
  label: React.ReactNode;
  /** 候補。 */
  items: ComboboxOption[];
  /** 選んだ項目の `value`。未選択は `null`。省くと、部品が自分で持つ。 */
  value?: string | null;
  /** はじめに選んでおく項目の `value`（`value` を省いたとき）。 */
  defaultValue?: string | null;
  /** 選んだとき・消したときに呼ばれる。 */
  onValueChange?: (value: string | null) => void;
  /** 何も打っていないときに、欄に薄く出す案内。 */
  placeholder?: string;
  /** 当てはまる候補が無いときの文言。 */
  emptyText?: React.ReactNode;
  /** true なら、打てず、候補も開かない。 */
  disabled?: boolean;
  /** 欄に足すクラス。 */
  className?: string;
};

/**
 * PoC: 打って絞り込みながら 1 つ選ぶ欄。UI SDK（`@ui-sdk/react/combobox`）で作った。
 * 欄の役割（combobox）・候補の一覧（listbox）・キーボードの操作・候補の絞り込みは UI SDK が持ち、
 * ここでは名前（Label）と見た目だけを付ける。候補はブラウザの top layer に出るので、親の `overflow` に切られない。
 */
function Combobox({
  label,
  items,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  emptyText = "該当する候補がありません",
  disabled = false,
  className,
}: ComboboxProps) {
  return (
    <ComboboxPrimitive<string>
      items={items}
      // `value` を渡さなければ、UI SDK が値を持つ（`undefined` を渡して「持たせる」ことにはしない）。
      {...(value === undefined ? { defaultValue } : { value })}
      onValueChange={(next) => onValueChange?.(next)}
      disabled={disabled}
    >
      <div data-slot="combobox-field" className="flex flex-col gap-1">
        <ComboboxLabel render={<Label disabled={disabled} />}>{label}</ComboboxLabel>
        <ComboboxInput
          placeholder={placeholder}
          className={cn(
            "min-h-9 w-full rounded-md border border-border-strong bg-bg px-2.5 py-1.5 text-base text-fg",
            // 狭い画面（指で押す）では 44px 以上・文字 16px（16px 未満だと、iPhone で入力のたびに画面が拡大される）。
            "max-sm:min-h-11 max-sm:text-lg",
            "placeholder:text-muted",
            "focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand",
            "disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        />
      </div>
      {/* 幅は、UI SDK が候補の枠に渡す「欄の幅」（--anchor-width）に合わせる。枠・余白・地は、UI SDK が付けないので、ここで付ける。 */}
      <ComboboxContent
        sideOffset={4}
        className="m-0 max-h-60 w-(--anchor-width) overflow-y-auto rounded-md border border-border bg-bg p-1 text-fg shadow-pop"
      >
        <ComboboxEmpty className="px-2.5 py-1.5 text-base text-fg-2 max-sm:text-lg">
          {emptyText}
        </ComboboxEmpty>
        <ComboboxList>
          {items.map((item) => (
            <ComboboxItem
              key={item.value}
              value={item.value}
              label={item.label}
              className={cn(
                "flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-base text-fg",
                "max-sm:min-h-11 max-sm:text-lg",
                // フォーカスは欄に残るので、いま指している候補は UI SDK の data-highlighted で示す。
                "data-highlighted:bg-hover",
              )}
            >
              {item.label}
              <ComboboxItemIndicator className="flex shrink-0 items-center text-brand">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </ComboboxPrimitive>
  );
}

export { Combobox };
export type { ComboboxOption, ComboboxProps };
