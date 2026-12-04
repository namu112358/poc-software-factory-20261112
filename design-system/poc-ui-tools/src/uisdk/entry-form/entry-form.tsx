"use client";

import { Button } from "@uisdk/ui/button";
import { FieldGroup } from "@uisdk/ui/field";
import * as React from "react";

import {
  AgreeField,
  CategoryField,
  DueDateField,
  TitleField,
  type Category,
} from "./entry-form-fields";

type EntryFormValues = {
  title: string;
  category: Category;
  dueDate: string;
  agree: true;
};

type EntryFormProps = {
  onSubmit: (values: EntryFormValues) => void;
};

type Draft = {
  title: string;
  category: Category | null;
  dueDate: string | null;
  agree: boolean;
};

type FieldName = keyof Draft;

type Errors = Partial<Record<FieldName, string>>;

const TITLE_MAX = 20;

// 誤りのある最初の欄にフォーカスを移すときの順。画面の上からの順と同じにする。
const FIELD_ORDER: FieldName[] = ["title", "category", "dueDate", "agree"];

const graphemes = new Intl.Segmenter("ja", { granularity: "grapheme" });

function validateTitle(value: string): string | undefined {
  const title = value.trim();
  if (title === "") {
    return "件名を入力してください";
  }
  if ([...graphemes.segment(title)].length > TITLE_MAX) {
    return `件名は ${TITLE_MAX} 文字までで入力してください`;
  }
  return undefined;
}

const VALIDATORS: { [Name in FieldName]: (draft: Draft) => string | undefined } = {
  title: (draft) => validateTitle(draft.title),
  category: (draft) => (draft.category === null ? "種別を選んでください" : undefined),
  dueDate: (draft) => (draft.dueDate === null ? "期日を選んでください" : undefined),
  agree: (draft) => (draft.agree ? undefined : "内容を確かめてから送信してください"),
};

function validate(draft: Draft): Errors {
  const errors: Errors = {};
  for (const name of FIELD_ORDER) {
    errors[name] = VALIDATORS[name](draft);
  }
  return errors;
}

function toValues(draft: Draft): EntryFormValues | null {
  if (draft.category === null || draft.dueDate === null || !draft.agree) {
    return null;
  }
  return {
    title: draft.title.trim(),
    category: draft.category,
    dueDate: draft.dueDate,
    agree: true,
  };
}

const EMPTY: Draft = { title: "", category: null, dueDate: null, agree: false };

function EntryForm({ onSubmit }: EntryFormProps) {
  const baseId = React.useId();
  const idOf = (name: FieldName) => `${baseId}-${name}`;
  const [draft, setDraft] = React.useState<Draft>(EMPTY);
  const [errors, setErrors] = React.useState<Errors>({});
  // 一度送ろうとして誤りが出た後は、欄を直すたびにその欄だけ確かめ直す。
  const [attempted, setAttempted] = React.useState(false);

  function change<Name extends FieldName>(name: Name, value: Draft[Name]) {
    const next = { ...draft, [name]: value };
    setDraft(next);
    if (attempted) {
      setErrors({ ...errors, [name]: VALIDATORS[name](next) });
    }
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(draft);
    const values = toValues(draft);
    const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name] !== undefined);
    setErrors(nextErrors);
    setAttempted(firstInvalid !== undefined);
    if (firstInvalid !== undefined) {
      event.currentTarget.ownerDocument.getElementById(idOf(firstInvalid))?.focus();
      return;
    }
    if (values !== null) {
      onSubmit(values);
    }
  }

  const fieldProps = <Name extends FieldName>(name: Name) => ({
    id: idOf(name),
    value: draft[name],
    error: errors[name],
    onChange: (value: Draft[Name]) => change(name, value),
  });

  return (
    <form noValidate onSubmit={handleSubmit} className="w-full max-w-sm">
      <FieldGroup>
        <TitleField {...fieldProps("title")} />
        <CategoryField {...fieldProps("category")} />
        <DueDateField {...fieldProps("dueDate")} />
        <AgreeField {...fieldProps("agree")} />
        <Button type="submit" className="self-start">
          送信する
        </Button>
      </FieldGroup>
    </form>
  );
}

export { EntryForm };
export type { EntryFormProps, EntryFormValues };
