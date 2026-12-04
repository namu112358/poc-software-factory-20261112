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
import { InputGroupAddon, InputGroupButton } from "@uisdk/ui/input-group";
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

/**
 * 候補を開閉するボタン。
 * 土台の ComboboxInput が出す開閉のボタンには名前を付けられないので、名前を付けたものを自分で置く。
 */
function NamedTrigger({ name, disabled }: { name: string; disabled: boolean }) {
  return (
    <InputGroupAddon align="inline-end">
      <ComboboxTrigger
        render={<InputGroupButton size="icon-xs" variant="ghost" />}
        aria-label={name}
        disabled={disabled}
      />
    </InputGroupAddon>
  );
}

/** 名前を打って絞り込みながら、候補から 1 つ選ぶ欄。 */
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

  return (
    <Field data-disabled={disabled}>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Combobox<string>
        items={items}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next) => onValueChange?.(next)}
        disabled={disabled}
      >
        <ComboboxInput
          id={inputId}
          placeholder={placeholder}
          disabled={disabled}
          showTrigger={false}
        >
          <NamedTrigger name={`${label}の候補を開く`} disabled={disabled} />
        </ComboboxInput>
        <ComboboxContent>
          {/* 土台の ComboboxEmpty は、候補の枠に data-empty が付く前提で隠れたままになるので、自分の data-empty で出す。 */}
          <ComboboxEmpty className="data-empty:flex">{emptyText}</ComboboxEmpty>
          <ComboboxList>
            {(item: ComboboxFieldItem) => (
              <ComboboxItem key={item.value} value={item.value}>
                {item.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  );
}
