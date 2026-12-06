"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@base/ui/combobox";
import { Field, FieldLabel } from "@base/ui/field";
import { useId } from "react";

export type ComboboxFieldItem = {
  value: string;
  label: string;
};

export type ComboboxFieldProps = {
  /** 欄の名前。目に見えるラベルとして出し、欄の読み上げの名前になる。 */
  label: string;
  items: readonly ComboboxFieldItem[];
  /** 選んだ項目の value。未選択は null。省くと部品が自分で持つ。 */
  value?: string | null;
  defaultValue?: string | null;
  /** 選んだとき・消したときに呼ばれる。 */
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
};

function findItem(
  items: readonly ComboboxFieldItem[],
  value: string | null | undefined,
): ComboboxFieldItem | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  return items.find((item) => item.value === value) ?? null;
}

/** `label` に打った文字を含む項目だけを残す（大文字・小文字は区別しない）。 */
function labelIncludes(item: ComboboxFieldItem, query: string): boolean {
  return item.label.toLowerCase().includes(query.trim().toLowerCase());
}

function isSameItem(a: ComboboxFieldItem, b: ComboboxFieldItem): boolean {
  return a.value === b.value;
}

export function ComboboxField({
  label,
  items,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  emptyText = "該当する候補がありません",
  disabled = false,
}: ComboboxFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;

  return (
    <Field data-disabled={disabled}>
      <FieldLabel id={labelId} htmlFor={id}>
        {label}
      </FieldLabel>
      <Combobox
        items={items}
        value={findItem(items, value)}
        defaultValue={findItem(items, defaultValue)}
        onValueChange={(item: ComboboxFieldItem | null) => onValueChange?.(item?.value ?? null)}
        filter={labelIncludes}
        isItemEqualToValue={isSameItem}
        disabled={disabled}
      >
        {/* 候補が開いている間、欄の外は読み上げから隠される。ラベルを id で指して、名前を保つ。 */}
        {/* 開くボタンは出さない。土台の部品では名前を付けられず、読み上げで「ボタン」としか読まれないため。 */}
        <ComboboxInput
          id={id}
          aria-labelledby={labelId}
          placeholder={placeholder}
          disabled={disabled}
          showTrigger={false}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList aria-labelledby={labelId}>
            {(item: ComboboxFieldItem) => (
              <ComboboxItem key={item.value} value={item}>
                {item.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  );
}
