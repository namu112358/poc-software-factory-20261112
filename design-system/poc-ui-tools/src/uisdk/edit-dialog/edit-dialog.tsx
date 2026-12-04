"use client";

import { Button } from "@uisdk/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@uisdk/ui/dialog";
import { Field, FieldError, FieldLabel } from "@uisdk/ui/field";
import { Input } from "@uisdk/ui/input";
import { useId, useRef, useState } from "react";

const EMPTY_NAME_MESSAGE = "名前を入力してください";

type EditDialogProps = {
  /** いまの名前。開いたとき、欄に入っている。 */
  name: string;
  /** 保存したとき、前後の空白を除いた名前で呼ばれる。Promise を返すと、終わるまで待つ。 */
  onSave: (name: string) => void | Promise<void>;
};

type EditFormProps = {
  name: string;
  pending: boolean;
  onSubmit: (name: string) => void;
};

function EditForm({ name, pending, onSubmit }: EditFormProps) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  const invalid = error !== "";

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    // 誤りのときは欄に残す。待つ間に押せなくなるボタンにフォーカスを残さない（閉じたとき、開くボタンへ戻れるように）。
    inputRef.current?.focus();
    const trimmed = value.trim();
    if (trimmed === "") {
      setError(EMPTY_NAME_MESSAGE);
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor={inputId}>名前</FieldLabel>
        <Input
          ref={inputRef}
          id={inputId}
          value={value}
          readOnly={pending}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? errorId : undefined}
          onValueChange={(next) => {
            setValue(next);
            setError("");
          }}
        />
        {invalid && <FieldError id={errorId}>{error}</FieldError>}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />} disabled={pending}>
          やめる
        </DialogClose>
        <Button type="submit" disabled={pending}>
          保存する
        </Button>
      </DialogFooter>
    </form>
  );
}

function EditDialog({ name, onSave }: EditDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  // 開くたびにフォームを作り直して、直した値と誤りを捨てる。
  const [openCount, setOpenCount] = useState(0);

  function handleOpenChange(next: boolean) {
    if (next) setOpenCount((count) => count + 1);
    setOpen(next);
  }

  async function save(trimmed: string) {
    const result = onSave(trimmed);
    if (result instanceof Promise) {
      setPending(true);
      try {
        await result;
      } catch {
        // 保存に失敗したら、開いたままにして、もう一度保存できるようにする。
        return;
      } finally {
        setPending(false);
      }
    }
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} dismissible={!pending}>
      <DialogTrigger render={<Button variant="outline" />}>名前を変える</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>名前を変える</DialogTitle>
          <DialogDescription>一覧に出る名前を入れてください。</DialogDescription>
        </DialogHeader>
        <EditForm
          key={openCount}
          name={name}
          pending={pending}
          onSubmit={(trimmed) => void save(trimmed)}
        />
      </DialogContent>
    </Dialog>
  );
}

export { EditDialog };
export type { EditDialogProps };
