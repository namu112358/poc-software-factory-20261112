"use client";

import { Button } from "@base/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@base/ui/field";
import { Input } from "@base/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef } from "react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type UseFormReturn,
  type UseFormSetError,
} from "react-hook-form";
import type { z } from "zod";

import { orderSchema, totalOf, type Order, type SubmitResult } from "../schema";

/** フォームが持つ値。数の欄が空のときは、明細は NaN、予算は null で持つ。 */
type OrderValues = z.input<typeof orderSchema>;
type OrderFormApi = UseFormReturn<OrderValues, unknown, Order>;

type OrderFormProps = {
  /** 手元の検証を通ったときだけ、検証を通った値で呼ばれる。サーバーの検証の結果を返す。 */
  onSubmit: (order: Order) => Promise<SubmitResult>;
};

const EMPTY_LINE: OrderValues["lines"][number] = { name: "", quantity: 1, unitPrice: Number.NaN };

const yen = new Intl.NumberFormat("ja-JP");

const FIELD_KEY = /^(?:title|budget|lines\.(?<index>\d+)\.(?:name|quantity|unitPrice))$/;

/** サーバーの誤りの鍵が、画面にある欄を指しているか。 */
function isFieldKey(key: string, lineCount: number): key is FieldPath<OrderValues> {
  const match = FIELD_KEY.exec(key);
  if (!match) {
    return false;
  }
  const index = match.groups?.index;
  return index === undefined || Number(index) < lineCount;
}

/** サーバーの誤りを、鍵に当たる欄に出す。"form" と、画面に無い欄の鍵は、フォームの上に出す。 */
function applyServerErrors(
  serverErrors: Record<string, string>,
  lineCount: number,
  setError: UseFormSetError<OrderValues>,
) {
  const formMessages: string[] = [];
  let focused = false;
  for (const [key, message] of Object.entries(serverErrors)) {
    if (isFieldKey(key, lineCount)) {
      setError(key, { type: "server", message }, { shouldFocus: !focused });
      focused = true;
    } else {
      formMessages.push(message);
    }
  }
  if (formMessages.length > 0) {
    setError("root.form", { type: "server", message: formMessages.join("\n") });
  }
}

/** 空の欄は null、それ以外は数にする（予算の欄）。 */
function toNullableNumber(value: unknown): number | null {
  return value === "" || value === null || value === undefined ? null : Number(value);
}

type FormFieldProps = React.ComponentProps<typeof Input> & {
  label: string;
  error: string | undefined;
};

/** ラベル・欄・誤りの文言を 1 組にして、誤りを欄の読み上げの説明につなぐ。 */
function FormField({ label, error, ...inputProps }: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        {...inputProps}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

type LineRowProps = {
  form: OrderFormApi;
  index: number;
  /** 行が 1 つだけのときは、消せない。 */
  removable: boolean;
  onRemove: () => void;
};

function LineRow({ form, index, removable, onRemove }: LineRowProps) {
  const { register, formState } = form;
  const errors = formState.errors.lines?.[index];
  const n = index + 1;
  return (
    <li className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
      <FormField
        label="品名"
        aria-label={`${n} 行目の品名`}
        error={errors?.name?.message}
        {...register(`lines.${index}.name`)}
      />
      <FormField
        label="数量"
        aria-label={`${n} 行目の数量`}
        type="number"
        inputMode="numeric"
        error={errors?.quantity?.message}
        {...register(`lines.${index}.quantity`, { valueAsNumber: true, deps: "budget" })}
      />
      <FormField
        label="単価"
        aria-label={`${n} 行目の単価`}
        type="number"
        inputMode="numeric"
        error={errors?.unitPrice?.message}
        {...register(`lines.${index}.unitPrice`, { valueAsNumber: true, deps: "budget" })}
      />
      <Button
        type="button"
        variant="outline"
        className="sm:mt-7"
        aria-label={`${n} 行目を消す`}
        disabled={!removable}
        onClick={onRemove}
      >
        消す
      </Button>
    </li>
  );
}

function Lines({ form }: { form: OrderFormApi }) {
  const { control, setFocus } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const total = totalOf(useWatch({ control, name: "lines" }));

  // 行を消すと、押したボタンが無くなる。フォーカスを、その場所に来た行の品名へ移す。
  const focusLineAfterRemove = useRef<number | null>(null);
  useEffect(() => {
    const index = focusLineAfterRemove.current;
    if (index === null) {
      return;
    }
    focusLineAfterRemove.current = null;
    setFocus(`lines.${Math.min(index, fields.length - 1)}.name`);
  }, [fields.length, setFocus]);

  return (
    <FieldSet>
      <FieldLegend>明細</FieldLegend>
      <ul className="flex flex-col gap-4">
        {fields.map((field, index) => (
          <LineRow
            key={field.id}
            form={form}
            index={index}
            removable={fields.length > 1}
            onRemove={() => {
              focusLineAfterRemove.current = index;
              remove(index);
            }}
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* append は、足した行の最初の欄（品名）にフォーカスを移す。 */}
        <Button type="button" variant="outline" onClick={() => append(EMPTY_LINE)}>
          行を足す
        </Button>
        <output className="text-sm font-medium">{`合計 ${yen.format(total)} 円`}</output>
      </div>
    </FieldSet>
  );
}

export function OrderForm({ onSubmit }: OrderFormProps) {
  const form = useForm<OrderValues, unknown, Order>({
    resolver: zodResolver(orderSchema),
    defaultValues: { title: "", budget: null, lines: [EMPTY_LINE] },
  });
  const { formState, handleSubmit, register, setError } = form;
  const { errors, isSubmitting } = formState;
  const formError = errors.root?.form?.message;

  const submit = handleSubmit(async (order) => {
    const result = await onSubmit(order);
    if (!result.ok) {
      applyServerErrors(result.errors, order.lines.length, setError);
    }
  });

  return (
    <form
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      {formError !== undefined && (
        <div role="alert" className="text-sm whitespace-pre-line text-destructive">
          {formError}
        </div>
      )}
      <FieldGroup>
        <FormField label="件名" error={errors.title?.message} {...register("title")} />
        <FormField
          label="予算"
          type="number"
          inputMode="numeric"
          error={errors.budget?.message}
          {...register("budget", { setValueAs: toNullableNumber })}
        />
      </FieldGroup>
      <Lines form={form} />
      <div>
        <Button type="submit" disabled={isSubmitting}>
          送信する
        </Button>
      </div>
    </form>
  );
}
