import { Button } from "@base/ui/button";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@base/ui/field";
import { Input } from "@base/ui/input";
import { useForm } from "@tanstack/react-form";
import { useEffect, useId, useRef, useState } from "react";

import { orderSchema, totalOf, type Order, type OrderLine, type SubmitResult } from "../schema";

type OrderFormProps = {
  /** 手元の検証を通ったときだけ、検証を通った値で呼ばれる。サーバーの検証の結果を返す。 */
  onSubmit: (order: Order) => Promise<SubmitResult>;
};

/** 空の行。単価は「まだ入れていない」を NaN で持つ（スキーマが「単価を入力してください」を出す）。 */
function emptyLine(): OrderLine {
  return { name: "", quantity: 1, unitPrice: Number.NaN };
}

const DEFAULT_VALUES: Order = { title: "", budget: null, lines: [emptyLine()] };

/** 数の欄に出す値。数でないとき（NaN・null）は空にする。 */
function numberInputValue(value: number | null): number | "" {
  return value === null || Number.isNaN(value) ? "" : value;
}

/** フォームのライブラリが持つ誤り（スキーマの issue か、サーバーの文言）から、文言だけを取り出す。 */
function messagesOf(errors: readonly unknown[]): string[] {
  const messages = new Set<string>();
  for (const error of errors) {
    if (typeof error === "string") {
      messages.add(error);
    } else if (
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string"
    ) {
      messages.add(error.message);
    }
  }
  return [...messages];
}

/** サーバーの誤りを、フォーム全体の文言と、欄の名前（"lines[0].name" の形）ごとの文言に分ける。 */
function splitServerErrors(errors: Record<string, string>) {
  const fields: Record<string, string> = {};
  let formMessage: string | null = null;
  for (const [key, message] of Object.entries(errors)) {
    if (key === "form") {
      formMessage = message;
    } else {
      fields[key.replaceAll(/\.(\d+)(?=\.|$)/g, "[$1]")] = message;
    }
  }
  return { fields, formMessage };
}

type LabelledInputProps = Omit<React.ComponentProps<typeof Input>, "id"> & {
  id: string;
  label: string;
  errors: readonly unknown[];
  fieldClassName?: string;
};

/** ラベル・欄・誤りの文言の 1 組。誤りがあるときは、欄の説明（aria-describedby）に文言をつなぐ。 */
function LabelledInput({ id, label, errors, fieldClassName, ...inputProps }: LabelledInputProps) {
  const messages = messagesOf(errors);
  const invalid = messages.length > 0;
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={invalid} className={fieldClassName}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        {...inputProps}
      />
      {invalid && (
        // 欄の誤りは、欄の説明として読まれる。いくつも同時に割り込んで読まれないように、alert にはしない。
        <FieldError
          id={errorId}
          role={undefined}
          errors={messages.map((message) => ({ message }))}
        />
      )}
    </Field>
  );
}

/** フォームの状態と、送るときの流れ（手元の検証 → 送る → サーバーの誤りを欄に置く）。 */
function useOrderForm(onSubmit: OrderFormProps["onSubmit"]) {
  const formRef = useRef<HTMLFormElement>(null);
  const [formError, setFormError] = useState<string | null>(null);
  /** 誤りが出るたびに増やす。描き終えた後で、誤りのある最初の欄にフォーカスを移すため。 */
  const [invalidCount, setInvalidCount] = useState(0);

  const form = useForm({
    defaultValues: DEFAULT_VALUES,
    validators: { onSubmit: orderSchema },
    onSubmitInvalid: () => {
      setInvalidCount((count) => count + 1);
    },
    onSubmit: async ({ value, formApi }) => {
      // フォームが持つ値は、スキーマを通る前のもの。前後の空白を除いた値は、スキーマから受け取る。
      const result = await onSubmit(orderSchema.parse(value));
      if (result.ok) {
        return;
      }
      const { fields, formMessage } = splitServerErrors(result.errors);
      // 送るときの誤りとして欄に置く。欄を打ち直すと、その欄の分だけをライブラリが消す。
      formApi.setErrorMap({ onSubmit: { fields } });
      setFormError(formMessage);
      setInvalidCount((count) => count + 1);
    },
  });

  useEffect(() => {
    if (invalidCount > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [invalidCount]);

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    void form.handleSubmit();
  };

  return { form, formRef, formError, handleSubmit };
}

type OrderFormApi = ReturnType<typeof useOrderForm>["form"];

function TitleField({ form, id }: { form: OrderFormApi; id: string }) {
  return (
    <form.Field name="title">
      {(field) => (
        <LabelledInput
          id={`${id}-title`}
          label="件名"
          name={field.name}
          value={field.state.value}
          errors={field.state.meta.errors}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value);
          }}
        />
      )}
    </form.Field>
  );
}

function BudgetField({ form, id }: { form: OrderFormApi; id: string }) {
  return (
    <form.Field name="budget">
      {(field) => (
        <LabelledInput
          id={`${id}-budget`}
          label="予算"
          type="number"
          inputMode="numeric"
          name={field.name}
          value={numberInputValue(field.state.value)}
          errors={field.state.meta.errors}
          onBlur={field.handleBlur}
          onChange={(event) => {
            // 文字で入る値を、ここで number にする。空は null。
            const next = event.target.valueAsNumber;
            field.handleChange(Number.isNaN(next) ? null : next);
          }}
        />
      )}
    </form.Field>
  );
}

type LineFieldProps = { form: OrderFormApi; id: string; index: number };

function LineNameField({
  form,
  id,
  index,
  rowToFocus,
}: LineFieldProps & { rowToFocus: React.RefObject<number | null> }) {
  return (
    <form.Field name={`lines[${index}].name`}>
      {(field) => (
        <LabelledInput
          id={`${id}-lines-${index}-name`}
          fieldClassName="min-w-40 flex-1"
          label="品名"
          aria-label={`${index + 1} 行目の品名`}
          ref={(element) => {
            if (element !== null && rowToFocus.current === index) {
              rowToFocus.current = null;
              element.focus();
            }
          }}
          name={field.name}
          value={field.state.value}
          errors={field.state.meta.errors}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value);
          }}
        />
      )}
    </form.Field>
  );
}

const LINE_NUMBER_LABELS = { quantity: "数量", unitPrice: "単価" } as const;

function LineNumberField({
  form,
  id,
  index,
  column,
}: LineFieldProps & { column: keyof typeof LINE_NUMBER_LABELS }) {
  const label = LINE_NUMBER_LABELS[column];
  return (
    <form.Field name={`lines[${index}].${column}`}>
      {(field) => (
        <LabelledInput
          id={`${id}-lines-${index}-${column}`}
          fieldClassName="w-28"
          label={label}
          aria-label={`${index + 1} 行目の${label}`}
          type="number"
          inputMode="numeric"
          name={field.name}
          value={numberInputValue(field.state.value)}
          errors={field.state.meta.errors}
          onBlur={field.handleBlur}
          onChange={(event) => {
            // 文字で入る値を、ここで number にする。空は NaN のまま持ち、スキーマが誤りにする。
            field.handleChange(event.target.valueAsNumber);
          }}
        />
      )}
    </form.Field>
  );
}

function LinesFieldSet({ form, id }: { form: OrderFormApi; id: string }) {
  /** 「行を足す」で足した行の番号。その行の品名の欄が描かれたときに、フォーカスを移す。 */
  const rowToFocus = useRef<number | null>(null);
  return (
    <form.Field name="lines" mode="array">
      {(linesField) => (
        <FieldSet>
          <FieldLegend>明細</FieldLegend>
          <FieldError
            errors={messagesOf(linesField.state.meta.errors).map((m) => ({ message: m }))}
          />
          <ul className="flex flex-col gap-4">
            {linesField.state.value.map((_line, index) => (
              // 行の値はフォームのライブラリが番号で持つので、行の鍵も、欄の名前（番号入り）にする。
              <li key={`${linesField.name}[${index}]`} className="flex flex-wrap items-start gap-2">
                <LineNameField form={form} id={id} index={index} rowToFocus={rowToFocus} />
                <LineNumberField form={form} id={id} index={index} column="quantity" />
                <LineNumberField form={form} id={id} index={index} column="unitPrice" />
                <Button
                  type="button"
                  variant="outline"
                  className="mt-7"
                  aria-label={`${index + 1} 行目を消す`}
                  disabled={linesField.state.value.length <= 1}
                  onClick={() => {
                    linesField.removeValue(index);
                  }}
                >
                  消す
                </Button>
              </li>
            ))}
          </ul>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                rowToFocus.current = linesField.state.value.length;
                linesField.pushValue(emptyLine());
              }}
            >
              行を足す
            </Button>
          </div>
        </FieldSet>
      )}
    </form.Field>
  );
}

export function OrderForm({ onSubmit }: OrderFormProps) {
  const id = useId();
  const { form, formRef, formError, handleSubmit } = useOrderForm(onSubmit);

  return (
    <form
      ref={formRef}
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={handleSubmit}
    >
      {formError !== null && <FieldError>{formError}</FieldError>}
      <TitleField form={form} id={id} />
      <BudgetField form={form} id={id} />
      <LinesFieldSet form={form} id={id} />
      <form.Subscribe selector={(state) => totalOf(state.values.lines)}>
        {(total) => (
          <p aria-live="polite" className="text-sm font-medium tabular-nums">
            {`合計 ${total.toLocaleString("en-US")} 円`}
          </p>
        )}
      </form.Subscribe>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <div>
            <Button type="submit" disabled={isSubmitting}>
              送信する
            </Button>
          </div>
        )}
      </form.Subscribe>
    </form>
  );
}
