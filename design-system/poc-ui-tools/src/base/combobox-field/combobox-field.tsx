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
  items: ComboboxFieldItem[];
  /** 選んだ項目の value。未選択は null。省くと部品が自分で持つ。 */
  value?: string | null;
  defaultValue?: string | null;
  /** 選んだとき・消したときに呼ばれる。 */
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
};

function findItem(items: ComboboxFieldItem[], value: string | null | undefined) {
  return items.find((item) => item.value === value) ?? null;
}

function isSameItem(item: ComboboxFieldItem, selected: ComboboxFieldItem) {
  return item.value === selected.value;
}

/**
 * 名前を打って絞り込みながら 1 つ選ぶ欄。
 * 土台には項目（`{ value, label }`）そのものを渡し、外には `value` の文字列だけを出す。
 */
export function ComboboxField({
  label,
  items,
  value,
  defaultValue = null,
  onValueChange,
  placeholder,
  emptyText = "該当する候補がありません",
  disabled = false,
}: ComboboxFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  // `value` を省いたとき（undefined）は、土台が自分で値を持つ。
  const selected = value === undefined ? undefined : findItem(items, value);

  return (
    <Field data-disabled={disabled}>
      <FieldLabel id={labelId} htmlFor={id}>
        {label}
      </FieldLabel>
      <Combobox
        items={items}
        value={selected}
        defaultValue={findItem(items, defaultValue)}
        onValueChange={(item: ComboboxFieldItem | null) => onValueChange?.(item?.value ?? null)}
        isItemEqualToValue={isSameItem}
        disabled={disabled}
      >
        {/*
          候補が開いている間、土台は欄の外（ラベルも）を読み上げから隠す。
          `htmlFor` だけだと、その間は欄の名前が空になるので、`aria-labelledby` でも結ぶ。
        */}
        <ComboboxInput
          id={id}
          aria-labelledby={labelId}
          placeholder={placeholder}
          disabled={disabled}
          showTrigger={false}
        />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText}</ComboboxEmpty>
          <ComboboxList>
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
