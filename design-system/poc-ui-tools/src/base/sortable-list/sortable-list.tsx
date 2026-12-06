"use client";

import { Toggle } from "@base-ui/react/toggle";
import { buttonVariants } from "@base/ui/button";
import { GripVerticalIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export type SortableListItem = { id: string; label: string };

export type SortableListProps = {
  /** 一覧の読み上げの名前 */
  label: string;
  /** はじめの並び。その後の並びは、部品が自分で持つ */
  items: SortableListItem[];
  /** 並べ替えを確定したとき、新しい並びの id で 1 回呼ばれる */
  onReorder?: (ids: string[]) => void;
};

type Grabbed = { id: string; before: SortableListItem[] };

function sameOrder(a: SortableListItem[], b: SortableListItem[]) {
  return a.length === b.length && a.every((item, index) => item.id === b[index]?.id);
}

function swapped(order: SortableListItem[], from: number, to: number) {
  const next = [...order];
  const moved = next.splice(from, 1);
  next.splice(to, 0, ...moved);
  return next;
}

/**
 * 並びを変えると、ブラウザーが動かした要素からフォーカスを外すことがある。
 * 並びが変わった描き直しの後に、入れておいた要素へフォーカスを戻す。
 */
function useFocusAfterReorder(order: SortableListItem[]) {
  const targetRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const element = targetRef.current;
    targetRef.current = null;
    if (element && document.activeElement !== element) {
      element.focus();
    }
  }, [order]);

  return {
    /** 次に並びが変わった後で、フォーカスを戻す要素を入れる。 */
    request: (element: HTMLElement | null) => {
      targetRef.current = element;
    },
    /** 並びを変えた描き直しの間に起きた blur かどうか。 */
    isRestoringFocus: (handle: HTMLElement) => targetRef.current === handle,
  };
}

/** 並び・つかんでいる項目・読み上げへの知らせを持つ。 */
function useSortableList(initial: SortableListItem[], onReorder?: (ids: string[]) => void) {
  const [order, setOrder] = useState(initial);
  const [grabbed, setGrabbed] = useState<Grabbed | null>(null);
  const [message, setMessage] = useState("");
  const focus = useFocusAfterReorder(order);

  function grab(item: SortableListItem) {
    setGrabbed({ id: item.id, before: order });
    setMessage(
      `${item.label} をつかみました。上下の矢印キーで動かし、スペースキーか Enter キーで置きます。Esc キーでやめます。`,
    );
  }

  function move(item: SortableListItem, delta: -1 | 1, handle: HTMLElement) {
    const from = order.findIndex((candidate) => candidate.id === item.id);
    const to = from + delta;
    if (from === -1 || to < 0 || to >= order.length) {
      return;
    }
    focus.request(handle);
    setOrder(swapped(order, from, to));
    setMessage(`${item.label}、${to + 1} 番目に動かしました。`);
  }

  function drop(item: SortableListItem) {
    const position = order.findIndex((candidate) => candidate.id === item.id) + 1;
    if (grabbed && !sameOrder(order, grabbed.before)) {
      onReorder?.(order.map((candidate) => candidate.id));
    }
    setGrabbed(null);
    setMessage(`${item.label} を ${position} 番目に置きました。`);
  }

  function cancel(item: SortableListItem, focusTarget: HTMLElement | null) {
    if (grabbed && !sameOrder(order, grabbed.before)) {
      focus.request(focusTarget);
      setOrder(grabbed.before);
    }
    setGrabbed(null);
    setMessage(`${item.label} の並べ替えをやめました。もとの並びに戻しました。`);
  }

  return {
    order,
    grabbedId: grabbed?.id ?? null,
    message,
    grab,
    move,
    drop,
    cancel,
    isRestoringFocus: focus.isRestoringFocus,
  };
}

type Sortable = ReturnType<typeof useSortableList>;

const handleClassName = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "cursor-grab data-pressed:cursor-grabbing data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary/80 data-pressed:hover:text-primary-foreground",
);

function SortableHandle({
  item,
  pressed,
  sortable,
}: {
  item: SortableListItem;
  pressed: boolean;
  sortable: Sortable;
}) {
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!pressed) {
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      sortable.move(item, event.key === "ArrowUp" ? -1 : 1, event.currentTarget);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      sortable.cancel(item, event.currentTarget);
    }
  }

  function handleBlur(event: FocusEvent<HTMLButtonElement>) {
    if (!pressed || sortable.isRestoringFocus(event.currentTarget)) {
      return;
    }
    const next = event.relatedTarget;
    sortable.cancel(item, next instanceof HTMLElement ? next : null);
  }

  return (
    <Toggle
      aria-label={`${item.label} を並べ替える`}
      pressed={pressed}
      onPressedChange={(nextPressed) => {
        if (nextPressed) {
          sortable.grab(item);
        } else {
          sortable.drop(item);
        }
      }}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      className={handleClassName}
    >
      <GripVerticalIcon aria-hidden="true" />
    </Toggle>
  );
}

/** 項目の順を、キーボードだけで入れ替えられる一覧。 */
export function SortableList({ label, items, onReorder }: SortableListProps) {
  const sortable = useSortableList(items, onReorder);

  return (
    <div data-slot="sortable-list" className="flex w-full max-w-sm flex-col">
      {/* ul・li・output は、それぞれ list・listitem・status の役割を自分で持つ（role を重ねて書くと検査で止まる）。 */}
      <ul aria-label={label} className="m-0 flex list-none flex-col gap-1 p-0">
        {sortable.order.map((item) => {
          const pressed = sortable.grabbedId === item.id;
          return (
            <li
              key={item.id}
              data-grabbed={pressed ? "" : undefined}
              className="flex items-center gap-2 rounded-lg border border-border bg-background py-1 pr-3 pl-1 text-sm text-foreground data-grabbed:border-ring data-grabbed:bg-muted data-grabbed:ring-3 data-grabbed:ring-ring/50"
            >
              <SortableHandle item={item} pressed={pressed} sortable={sortable} />
              <span>{item.label}</span>
            </li>
          );
        })}
      </ul>
      <output className="sr-only">{sortable.message}</output>
    </div>
  );
}
