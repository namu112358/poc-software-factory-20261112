"use client";

import { Button } from "@base/ui/button";
import { Calendar, CalendarDayButton } from "@base/ui/calendar";
import { Checkbox } from "@base/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@base/ui/field";
import { Input } from "@base/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@base/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@base/ui/select";
import { CalendarIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { DayButton } from "react-day-picker";
import { ja } from "react-day-picker/locale";

type Category = "consult" | "request" | "report";

export type EntryFormValues = {
  /** 件名 */
  title: string;
  /** 種別 */
  category: Category;
  /** 期日。"2026-12-15" の形（その土地の日付） */
  dueDate: string;
  /** 確かめの印 */
  agree: true;
};

/** 入れている途中の値。まだ選んでいない欄がある。 */
type Draft = {
  title: string;
  category: Category | null;
  dueDate: Date | undefined;
  agree: boolean;
};

type FieldName = keyof Draft;
type Errors = Partial<Record<FieldName, string>>;

type FieldProps<Name extends FieldName, Element extends HTMLElement> = {
  value: Draft[Name];
  error: string | undefined;
  onChange: (value: Draft[Name]) => void;
  ref: React.Ref<Element>;
};

const TITLE_MAX = 20;

const EMPTY: Draft = { title: "", category: null, dueDate: undefined, agree: false };

const CATEGORY_ITEMS: ReadonlyArray<{ value: Category; label: string }> = [
  { value: "consult", label: "相談" },
  { value: "request", label: "依頼" },
  { value: "report", label: "報告" },
];

// 誤りのある最初の欄へフォーカスを移すときの順。
const FIELD_ORDER: readonly FieldName[] = ["title", "category", "dueDate", "agree"];

function formatDate(date: Date, separator: string): string {
  const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return parts.map((part) => String(part).padStart(2, "0")).join(separator);
}

function titleError(title: string): string | undefined {
  const trimmed = title.trim();
  if (trimmed === "") {
    return "件名を入力してください";
  }
  if (Array.from(trimmed).length > TITLE_MAX) {
    return "件名は 20 文字までで入力してください";
  }
  return undefined;
}

function validate(draft: Draft): Errors {
  return {
    title: titleError(draft.title),
    category: draft.category === null ? "種別を選んでください" : undefined,
    dueDate: draft.dueDate === undefined ? "期日を選んでください" : undefined,
    agree: draft.agree ? undefined : "内容を確かめてから送信してください",
  };
}

function toValues(draft: Draft): EntryFormValues | undefined {
  if (draft.category === null || draft.dueDate === undefined || !draft.agree) {
    return undefined;
  }
  return {
    title: draft.title.trim(),
    category: draft.category,
    dueDate: formatDate(draft.dueDate, "-"),
    agree: true,
  };
}

function TitleField({ value, error, onChange, ref }: FieldProps<"title", HTMLInputElement>) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>件名</FieldLabel>
      <Input
        ref={ref}
        id={id}
        type="text"
        value={value}
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : errorId}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

function CategoryField({ value, error, onChange, ref }: FieldProps<"category", HTMLButtonElement>) {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel id={labelId} htmlFor={id}>
        種別
      </FieldLabel>
      <Select items={CATEGORY_ITEMS} value={value} onValueChange={onChange}>
        <SelectTrigger
          ref={ref}
          id={id}
          className="w-full"
          aria-labelledby={labelId}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : errorId}
        >
          <SelectValue placeholder="選んでください" />
        </SelectTrigger>
        <SelectContent>
          {CATEGORY_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

type DueDateCalendarProps = {
  value: Date | undefined;
  onSelect: (date: Date) => void;
};

// `ui/calendar` の日のボタンは、矢印キーで移った先の日にフォーカスを移す処理が、ボタンにつながっていない
// （ref を作るだけで渡していない）。`shadcn/` は変えられないので、ここで ref を渡して、つなぐ。
// `CalendarDayButton` は受け取った props をそのままボタンに渡すので、ref も届く（型には ref が無い）。
const DayButtonWithRef: React.ComponentType<
  React.ComponentProps<typeof CalendarDayButton> & { ref: React.Ref<HTMLButtonElement> }
> = CalendarDayButton;

function FocusableDayButton(props: React.ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  const { focused } = props.modifiers;
  useEffect(() => {
    if (focused) {
      ref.current?.focus();
    }
  }, [focused]);
  return <DayButtonWithRef ref={ref} locale={ja} {...props} />;
}

function DueDateCalendar({ value, onSelect }: DueDateCalendarProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  return (
    <PopoverContent
      ref={popupRef}
      aria-label="期日のカレンダー"
      align="start"
      className="w-auto p-0"
      // 開いたら、月を送るボタンではなく、日（選んだ日、無ければ今日）にフォーカスを入れる。
      initialFocus={() =>
        popupRef.current?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ?? true
      }
    >
      <Calendar
        mode="single"
        required
        locale={ja}
        selected={value}
        defaultMonth={value}
        components={{ DayButton: FocusableDayButton }}
        onSelect={onSelect}
      />
    </PopoverContent>
  );
}

function DueDateField({ value, error, onChange, ref }: FieldProps<"dueDate", HTMLButtonElement>) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const errorId = `${id}-error`;
  const [open, setOpen] = useState(false);
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel id={labelId} htmlFor={id}>
        期日
      </FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              ref={ref}
              id={id}
              type="button"
              variant="outline"
              className="justify-between font-normal"
              aria-labelledby={`${labelId} ${valueId}`}
              aria-invalid={error !== undefined}
              aria-describedby={error === undefined ? undefined : errorId}
            />
          }
        >
          <span id={valueId}>{value === undefined ? "日付を選ぶ" : formatDate(value, "/")}</span>
          <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
        </PopoverTrigger>
        <DueDateCalendar
          value={value}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
        />
      </Popover>
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

function AgreeField({ value, error, onChange, ref }: FieldProps<"agree", HTMLElement>) {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={error !== undefined}>
      <div className="flex items-center gap-2">
        <Checkbox
          ref={ref}
          id={id}
          checked={value}
          aria-labelledby={labelId}
          aria-invalid={error !== undefined}
          aria-describedby={error === undefined ? undefined : errorId}
          onCheckedChange={onChange}
        />
        <FieldLabel id={labelId} htmlFor={id}>
          内容を確かめました
        </FieldLabel>
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

function useEntryForm(onSubmit: (values: EntryFormValues) => void) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const refs = {
    title: useRef<HTMLInputElement>(null),
    category: useRef<HTMLButtonElement>(null),
    dueDate: useRef<HTMLButtonElement>(null),
    agree: useRef<HTMLElement>(null),
  };

  function change<Name extends FieldName>(name: Name, value: Draft[Name]) {
    const next = { ...draft, [name]: value };
    setDraft(next);
    // 誤りの出ている欄だけ、直したその場で確かめ直す（まだ送っていない欄には誤りを出さない）。
    if (errors[name] !== undefined) {
      setErrors({ ...errors, [name]: validate(next)[name] });
    }
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(draft);
    setErrors(nextErrors);
    const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name] !== undefined);
    if (firstInvalid !== undefined) {
      refs[firstInvalid].current?.focus();
      return;
    }
    const values = toValues(draft);
    if (values !== undefined) {
      onSubmit(values);
    }
  }

  return { draft, errors, refs, change, handleSubmit };
}

export function EntryForm({ onSubmit }: { onSubmit: (values: EntryFormValues) => void }) {
  const { draft, errors, refs, change, handleSubmit } = useEntryForm(onSubmit);
  return (
    <form noValidate onSubmit={handleSubmit} className="w-full max-w-sm">
      <FieldGroup>
        <TitleField
          ref={refs.title}
          value={draft.title}
          error={errors.title}
          onChange={(value) => change("title", value)}
        />
        <CategoryField
          ref={refs.category}
          value={draft.category}
          error={errors.category}
          onChange={(value) => change("category", value)}
        />
        <DueDateField
          ref={refs.dueDate}
          value={draft.dueDate}
          error={errors.dueDate}
          onChange={(value) => change("dueDate", value)}
        />
        <AgreeField
          ref={refs.agree}
          value={draft.agree}
          error={errors.agree}
          onChange={(value) => change("agree", value)}
        />
        <Field>
          <Button type="submit">送信する</Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
