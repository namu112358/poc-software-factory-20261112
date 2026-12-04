"use client";

import { Button } from "@base/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@base/ui/dialog";
import { Field, FieldError, FieldLabel } from "@base/ui/field";
import { Input } from "@base/ui/input";
import * as React from "react";

type EditDialogProps = {
  /** いまの名前。開いたとき、欄に入っている。 */
  name: string;
  /** 保存したとき、前後の空白を除いた名前で呼ばれる。Promise を返すと、終わるまで待つ。 */
  onSave: (name: string) => void | Promise<void>;
};

/** 保存を呼び、Promise が返ったら終わるまで待つ。終わったら `onSaved` を呼ぶ。 */
function useSave(onSave: EditDialogProps["onSave"], onSaved: () => void) {
  const [saving, setSaving] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  async function waitForSave(result: Promise<void>) {
    setSaving(true);
    setFailed(false);
    try {
      await result;
      onSaved();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function save(name: string) {
    if (saving) {
      return;
    }
    const result = onSave(name);
    if (result instanceof Promise) {
      void waitForSave(result);
      return;
    }
    onSaved();
  }

  return { saving, failed, save, clearFailure: () => setFailed(false) };
}

type NameFieldProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  invalid: boolean;
  readOnly: boolean;
  onValueChange: (value: string) => void;
};

/** 「名前」の欄。誤りの文言は、欄の読み上げの説明に入れる。 */
function NameField({ inputRef, value, invalid, readOnly, onValueChange }: NameFieldProps) {
  const id = React.useId();
  const errorId = `${id}-error`;
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>名前</FieldLabel>
      <Input
        ref={inputRef}
        id={id}
        name="name"
        autoComplete="off"
        value={value}
        readOnly={readOnly}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {invalid ? <FieldError id={errorId}>名前を入力してください</FieldError> : null}
    </Field>
  );
}

type EditFormProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  name: string;
  saving: boolean;
  failed: boolean;
  onSubmit: (name: string) => void;
};

/** ダイアログの中のフォーム。開くたびに作り直されるので、欄と誤りは元に戻る。 */
function EditForm({ inputRef, name, saving, failed, onSubmit }: EditFormProps) {
  const [value, setValue] = React.useState(name);
  const [submitted, setSubmitted] = React.useState(false);
  const trimmed = value.trim();
  // 誤りは、保存しようとした後にだけ出す。
  const invalid = submitted && trimmed === "";

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (trimmed === "") {
      inputRef.current?.focus();
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit}>
      <NameField
        inputRef={inputRef}
        value={value}
        invalid={invalid}
        readOnly={saving}
        onValueChange={setValue}
      />
      {failed ? <FieldError>保存できませんでした。もう一度お試しください。</FieldError> : null}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />} disabled={saving}>
          やめる
        </DialogClose>
        <Button type="submit" disabled={saving}>
          保存する
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * 名前を変えるダイアログ。ボタンを押すと開き、中のフォームで名前を直して保存する。
 * 保存を待っている間は閉じない（結果が分からないまま画面から消えないようにするため）。
 */
function EditDialog({ name, onSave }: EditDialogProps) {
  const [open, setOpen] = React.useState(false);
  // 開くたびに増やして、フォームを作り直す（閉じる動きの途中で開き直しても、前の入力が残らない）。
  const [session, setSession] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { saving, failed, save, clearFailure } = useSave(onSave, () => setOpen(false));

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && saving) {
      return;
    }
    if (nextOpen) {
      clearFailure();
      setSession((count) => count + 1);
    }
    setOpen(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>名前を変える</DialogTrigger>
      <DialogContent showCloseButton={false} initialFocus={inputRef}>
        <DialogHeader>
          <DialogTitle>名前を変える</DialogTitle>
          <DialogDescription>一覧に出る名前を入れてください。</DialogDescription>
        </DialogHeader>
        <EditForm
          key={session}
          inputRef={inputRef}
          name={name}
          saving={saving}
          failed={failed}
          onSubmit={save}
        />
      </DialogContent>
    </Dialog>
  );
}

export { EditDialog };
export type { EditDialogProps };
