"use client";

import {
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from "@ui-sdk/react/calendar";
import { Button, buttonVariants } from "@uisdk/ui/button";
import { Calendar, CalendarDay } from "@uisdk/ui/calendar";
import { Checkbox } from "@uisdk/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@uisdk/ui/field";
import { Input } from "@uisdk/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@uisdk/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@uisdk/ui/select";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

type Category = "consult" | "request" | "report";

const CATEGORIES: { value: Category; label: string }[] = [
  { value: "consult", label: "相談" },
  { value: "request", label: "依頼" },
  { value: "report", label: "報告" },
];

function isCategory(value: unknown): value is Category {
  return CATEGORIES.some((category) => category.value === value);
}

type FieldProps<Value> = {
  /** 欄の id。ラベルは `${id}-label`、誤りの文言は `${id}-error` になる。 */
  id: string;
  value: Value;
  error: string | undefined;
  onChange: (value: Value) => void;
};

const labelIdOf = (id: string) => `${id}-label`;
const errorIdOf = (id: string) => `${id}-error`;

/** 誤りがあるときだけ、欄に付ける属性。 */
function invalidProps(id: string, error: string | undefined) {
  return error === undefined
    ? {}
    : ({ "aria-invalid": true, "aria-describedby": errorIdOf(id) } as const);
}

function ErrorText({ id, error }: { id: string; error: string | undefined }) {
  return error === undefined ? null : <FieldError id={errorIdOf(id)}>{error}</FieldError>;
}

function TitleField({ id, value, error, onChange }: FieldProps<string>) {
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel id={labelIdOf(id)} htmlFor={id}>
        件名
      </FieldLabel>
      <Input
        id={id}
        type="text"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        {...invalidProps(id, error)}
      />
      <ErrorText id={id} error={error} />
    </Field>
  );
}

function CategoryField({ id, value, error, onChange }: FieldProps<Category | null>) {
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel id={labelIdOf(id)} htmlFor={id}>
        種別
      </FieldLabel>
      <Select
        items={CATEGORIES}
        value={value}
        placeholder="選んでください"
        onValueChange={(next) => onChange(isCategory(next) ? next : null)}
      >
        <SelectTrigger
          id={id}
          aria-labelledby={labelIdOf(id)}
          className="w-full"
          {...invalidProps(id, error)}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CATEGORIES.map((category) => (
            <SelectItem key={category.value} value={category.value}>
              {category.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ErrorText id={id} error={error} />
    </Field>
  );
}

const monthButtonClass = cn(
  buttonVariants({ variant: "ghost" }),
  "size-(--cell-size) p-0 select-none data-disabled:opacity-50",
);

// `ui/calendar` の既定の並びは、月の見出し（h2）を表（role="grid"）の中に置くので、axe の
// aria-required-children に当たる。見出しを表の外に出した並びを、同じ部品と同じ見た目で組む。
function DueDateCalendar({
  value,
  onChange,
}: Pick<FieldProps<string | null>, "value" | "onChange">) {
  return (
    <Calendar
      locale="ja-JP"
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") {
          onChange(next);
        }
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-1">
          <CalendarPrevious aria-label="前の月" className={monthButtonClass}>
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
          </CalendarPrevious>
          <CalendarHeading className="text-sm font-medium select-none" />
          <CalendarNext aria-label="次の月" className={monthButtonClass}>
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </CalendarNext>
        </div>
        <CalendarGrid className="w-full border-collapse">
          <CalendarWeekdays className="[&>tr]:flex">
            {(index) => (
              <CalendarWeekday
                index={index}
                className="flex-1 text-[0.8rem] font-normal text-muted-foreground select-none"
              />
            )}
          </CalendarWeekdays>
          <CalendarWeeks className="[&>tr]:mt-2 [&>tr]:flex [&>tr]:w-full [&>tr>td]:flex-1">
            {(cell) => <CalendarDay value={cell.date} />}
          </CalendarWeeks>
        </CalendarGrid>
      </div>
    </Calendar>
  );
}

function DueDateField({ id, value, error, onChange }: FieldProps<string | null>) {
  const [open, setOpen] = React.useState(false);
  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel id={labelIdOf(id)} htmlFor={id}>
        期日
      </FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<Button type="button" variant="outline" />}
          id={id}
          aria-labelledby={`${labelIdOf(id)} ${id}`}
          className="justify-start font-normal"
          {...invalidProps(id, error)}
        >
          <CalendarIcon aria-hidden="true" />
          {value === null ? "日付を選ぶ" : value.replaceAll("-", "/")}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-auto p-0"
          aria-label="期日のカレンダー"
          // 既定では最初のボタン（前の月）に入る。矢印キーで日を移れるように、日に入れる。
          initialFocus='[data-slot="calendar-day"][tabindex="0"]'
        >
          <DueDateCalendar
            value={value}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <ErrorText id={id} error={error} />
    </Field>
  );
}

function AgreeField({ id, value, error, onChange }: FieldProps<boolean>) {
  return (
    <Field data-invalid={error !== undefined}>
      <div className="flex items-center gap-2">
        <Checkbox
          id={id}
          aria-labelledby={labelIdOf(id)}
          checked={value}
          onCheckedChange={(checked) => onChange(checked === true)}
          {...invalidProps(id, error)}
        />
        <FieldLabel id={labelIdOf(id)} htmlFor={id}>
          内容を確かめました
        </FieldLabel>
      </div>
      <ErrorText id={id} error={error} />
    </Field>
  );
}

export { AgreeField, CategoryField, DueDateField, TitleField };
export type { Category };
