"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@uisdk/ui/combobox";
import { Field, FieldLabel } from "@uisdk/ui/field";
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
  const inputId = useId();
  const itemToLabel = (itemValue: string) =>
    items.find((item) => item.value === itemValue)?.label ?? itemValue;

  return (
    <Field data-disabled={disabled}>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Combobox<string>
        // value を省いたとき（undefined）は、部品が自分で値を持つ。
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        onValueChange={(next) => onValueChange?.(next)}
        itemToLabel={itemToLabel}
        disabled={disabled}
      >
        {/* 土台の ComboboxInput が持つ開くボタンには名前を付けられないので、名前を付けたものを自分で置く。 */}
        <ComboboxInput
          id={inputId}
          placeholder={placeholder}
          disabled={disabled}
          showTrigger={false}
        >
          <ComboboxTrigger
            aria-label={`${label}の候補を開く`}
            disabled={disabled}
            className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-muted disabled:pointer-events-none"
          />
        </ComboboxInput>
        <ComboboxFieldOptions items={items} emptyText={emptyText} />
      </Combobox>
    </Field>
  );
}

function ComboboxFieldOptions({
  items,
  emptyText,
}: {
  items: ComboboxFieldItem[];
  emptyText: string;
}) {
  return (
    <ComboboxContent>
      {/* 土台の ComboboxEmpty は、候補の枠に data-empty が付く前提で隠れたままになるので、自分の data-empty で出す。 */}
      <ComboboxEmpty className="data-empty:flex">{emptyText}</ComboboxEmpty>
      <ComboboxList>
        {items.map((item) => (
          <ComboboxItem key={item.value} value={item.value} label={item.label}>
            {item.label}
          </ComboboxItem>
        ))}
      </ComboboxList>
    </ComboboxContent>
  );
}
