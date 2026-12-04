"use client";

import {
  createChange,
  createReorder,
  definePrimitive,
  type ChangeDetails,
  type ReorderDraft,
  type ReorderMessage,
  type ReorderReason,
} from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";
import { buttonVariants } from "@uisdk/ui/button";
import { GripVertical } from "lucide-react";

import { cn } from "@/lib/utils";

type SortableListItem = { id: string; label: string };

type SortableListProps = {
  /** 一覧の読み上げの名前。 */
  label: string;
  /** はじめの並び。その後の並びは、部品が自分で持つ。 */
  items: SortableListItem[];
  /** 並べ替えを確定したとき、新しい並びの id で 1 回呼ばれる。 */
  onReorder?: (ids: string[]) => void;
};

type SortableOptions = {
  defaultValue?: string[];
  onValueChange?: (value: string[], details: ChangeDetails<ReorderReason>) => void;
};

type SortableState = {
  value: string[];
  moving: ReorderDraft | null;
  status: string;
};

function statusText({ type, label, position, total }: ReorderMessage): string {
  switch (type) {
    case "grab":
      return `${label} をつかみました。${position} 番目（全 ${total} 件）。上下の矢印キーで動かし、Space キーか Enter キーで置きます。Esc キーでやめます。`;
    case "move":
      return `${label}、${position} 番目`;
    case "drop":
      return `${label} を ${position} 番目に置きました。`;
    case "cancel":
      return `${label} の並べ替えをやめました。もとの並びに戻しました。`;
  }
}

// フォーカスが外れてから、やめたと見なすまでの待ち時間（ミリ秒）。
const BLUR_GRACE = 50;

const sortableList = definePrimitive({
  name: "sortable-list",
  options: { defaultValue: "list", onValueChange: "callback" },
  state: (options: SortableOptions): SortableState => ({
    value: options.defaultValue ?? [],
    moving: null,
    status: "",
  }),
  api: (context) => {
    const change = createChange(context);
    const reorder = createReorder(context, {
      slot: "item",
      key: "value",
      draft: "moving",
      set: (value, details) => change("value", value, details),
      // 読み上げは role="status" の要素に 1 回だけ出す。共有の知らせの領域には空の文言を渡し、二重に読まれないようにする。
      message: (message) => {
        context.store.set({ status: statusText(message) });
        return "";
      },
    });

    const heldByKeyboard = (key: string) => {
      const { moving } = context.store.get();
      return moving !== null && !moving.pointer && moving.key === key;
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    context.onDestroy(() => clearTimeout(timer));

    return {
      reorder,
      blur(event: FocusEvent, key: string) {
        if (!heldByKeyboard(key)) {
          return;
        }
        if (event.relatedTarget !== null) {
          reorder.cancel();
          return;
        }
        // 項目が動くと、ブラウザーがいったんフォーカスを外し、土台がすぐに戻す。戻らなかったときだけ、やめる。
        clearTimeout(timer);
        timer = setTimeout(() => {
          const handle = context.element("handle", key);
          if (heldByKeyboard(key) && handle?.ownerDocument.activeElement !== handle) {
            reorder.cancel();
          }
        }, BLUR_GRACE);
      },
    };
  },
  slots: (slot) => ({
    root: slot({}),
    list: slot<{}, { order: string[] }>({
      role: "list",
      state: (state, { api }) => ({ order: api.reorder.order(state) }),
    }),
    item: slot<{ value: string }>({
      props: { value: "string" },
      role: "listitem",
      attrs: (state, part) => ({
        "data-moving": part.api.reorder.moving(state, part.key) ? "" : undefined,
        "data-dragging": part.api.reorder.dragging(state, part.key) ? "" : undefined,
      }),
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    handle: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({
        type: "button",
        "aria-pressed": String(part.api.reorder.moving(state, part.key)),
      }),
      on: {
        keydown: (event, { api, key }) => {
          api.reorder.keydown(event, key);
        },
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
        blur: (event, { api, key }) => api.blur(event, key),
      },
    }),
    status: slot<{}, { message: string }>({
      role: "status",
      state: (state) => ({ message: state.status }),
    }),
  }),
});

const parts = createParts(sortableList, {
  root: "div",
  list: "div",
  item: "div",
  handle: "button",
  status: "div",
});

function SortableList({ label, items, onReorder }: SortableListProps) {
  const labels = new Map(items.map((item) => [item.id, item.label]));

  return (
    <parts.Root
      defaultValue={items.map((item) => item.id)}
      onValueChange={(ids) => onReorder?.(ids)}
      className="w-full max-w-sm"
    >
      <parts.List aria-label={label} className="flex flex-col gap-1.5">
        {({ order }) =>
          order.map((id) => {
            const text = labels.get(id);
            if (text === undefined) {
              return null;
            }
            return (
              <parts.Item
                key={id}
                value={id}
                className="flex items-center gap-2 rounded-lg border border-border bg-background p-1 pr-3 text-sm text-foreground data-dragging:relative data-dragging:z-10 data-dragging:translate-x-(--drag-x) data-dragging:translate-y-(--drag-y) data-dragging:shadow-md data-moving:border-ring data-moving:bg-muted data-moving:ring-3 data-moving:ring-ring/50"
              >
                <parts.Handle
                  value={id}
                  aria-label={`${text} を並べ替える`}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "cursor-grab touch-none text-muted-foreground aria-pressed:cursor-grabbing aria-pressed:bg-background aria-pressed:text-foreground max-sm:size-11",
                  )}
                >
                  <GripVertical aria-hidden="true" />
                </parts.Handle>
                <span>{text}</span>
              </parts.Item>
            );
          })
        }
      </parts.List>
      <parts.Status className="sr-only">{({ message }) => message}</parts.Status>
    </parts.Root>
  );
}

export { SortableList, type SortableListItem, type SortableListProps };
