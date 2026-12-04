"use client";

import {
  type ChangeDetails,
  createChange,
  createReorder,
  definePrimitive,
  type ReorderDraft,
  type ReorderMessage,
  type ReorderReason,
} from "@ui-sdk/core";
import { usePart, usePrimitive } from "@ui-sdk/react/primitive";
import { buttonVariants } from "@uisdk/ui/button";
import { GripVerticalIcon } from "lucide-react";
import * as React from "react";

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
  /** 項目の読み上げの名前を、id から引く。 */
  labelOf?: (id: string) => string | undefined;
  /** 読み上げへの知らせの文言が決まるたびに呼ばれる。 */
  onAnnounce?: (text: string) => void;
};

type SortableState = {
  /** 確定している並び（項目の id）。 */
  value: string[];
  /** つかんでいる間の、仮の並び。つかんでいないときは null。 */
  draft: ReorderDraft | null;
};

/** 読み上げへの知らせの文言。動かしたときは、項目の名前と「<n> 番目」を入れる。 */
function messageOf({ type, label, position }: ReorderMessage): string {
  switch (type) {
    case "grab":
      return `${label} をつかみました。上下の矢印キーで動かし、スペースキーか Enter キーで置きます。Esc キーでやめます。`;
    case "move":
      return `${label}、${position} 番目`;
    case "drop":
      return `${label} を ${position} 番目に置きました。`;
    case "cancel":
      return `${label} の並べ替えをやめました。`;
  }
}

/**
 * 並べ替えの振る舞い。つかむ・動かす・置く・やめる、は ui-sdk の `createReorder` に任せ、
 * ここでは、並びの持ち方と、一覧・項目・つまみの役割だけを決める。
 */
const sortableList = definePrimitive({
  name: "sortable-list",
  options: {
    defaultValue: "list",
    onValueChange: "callback",
    labelOf: "value",
    onAnnounce: "callback",
  },
  state: (options: SortableOptions): SortableState => ({
    value: options.defaultValue ?? [],
    draft: null,
  }),
  api: (context) => {
    const change = createChange(context);
    const reorder = createReorder<SortableState, { value: string }>(context, {
      slot: "item",
      key: "value",
      draft: "draft",
      set: (value, details) => change("value", value, details),
      label: (key) => context.options().labelOf?.(key),
      // 知らせは、部品の中の role="status" の要素に出す。ui-sdk が持つ読み上げの場所にも
      // 同じ文言を入れると 2 回読まれるので、そちらには空の文言を返す。
      message: (message) => {
        context.options().onAnnounce?.(messageOf(message));
        return "";
      },
    });
    return { reorder };
  },
  slots: (slot) => ({
    root: slot({ role: "list" }),
    item: slot<{ value: string }, { moving: boolean; dragging: boolean }>({
      role: "listitem",
      props: { value: "string" },
      state: (state, { api, key }) => ({
        moving: api.reorder.moving(state, key),
        dragging: api.reorder.dragging(state, key),
      }),
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
    handle: slot<{ value: string }, { pressed: boolean }>({
      role: "button",
      focus: "native",
      props: { value: "string" },
      attrs: (state, { api, key }) => ({
        type: "button",
        "aria-pressed": String(api.reorder.moving(state, key)),
      }),
      state: (state, { api, key }) => ({ pressed: api.reorder.moving(state, key) }),
      // キーを使わない押し方（読み上げの操作など）でも、つかむ・置くができるようにする。
      press: ({ api, key, store }, event) => {
        if (api.reorder.moving(store.get(), key)) api.reorder.drop(event);
        else api.reorder.grab(key);
      },
      on: {
        keydown: (event, { api, key }) => {
          api.reorder.keydown(event, key);
        },
        pointerdown: (event, { api, key }) => api.reorder.pointerdown(event, key),
        // Tab キー以外でフォーカスが外れたとき（ほかの所を押した、など）も、やめたのと同じに扱う。
        // 並びが変わる間に一時的にフォーカスが外れることがあるので、落ち着いてから確かめる。
        blur: (_event, { api, key, store, el }) => {
          setTimeout(() => {
            const draft = store.get().draft;
            if (draft?.key !== key || draft.pointer) return;
            if (el?.ownerDocument.activeElement !== el) api.reorder.cancel();
          }, 0);
        },
      },
    }),
  }),
});

function SortableHandle({ id, label }: SortableListItem) {
  return usePart(
    sortableList,
    "handle",
    { value: id },
    {
      "aria-label": `${label} を並べ替える`,
      className: ({ pressed }) =>
        cn(
          buttonVariants({ variant: "ghost", size: "icon-sm" }),
          "cursor-grab touch-none text-muted-foreground",
          pressed && "cursor-grabbing bg-muted text-foreground",
        ),
      children: <GripVerticalIcon aria-hidden="true" />,
    },
    "button",
  );
}

function SortableItem({ id, label }: SortableListItem) {
  return usePart(
    sortableList,
    "item",
    { value: id },
    {
      className: ({ moving, dragging }) =>
        cn(
          "flex items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-card-foreground",
          moving && "border-ring bg-muted ring-3 ring-ring/50",
          dragging && "relative z-10 translate-x-(--drag-x) translate-y-(--drag-y) shadow-md",
        ),
      children: (
        <>
          <SortableHandle id={id} label={label} />
          <span>{label}</span>
        </>
      ),
    },
    "li",
  );
}

/** 項目の順を、キーボードだけで入れ替えられる一覧。 */
function SortableList({ label, items, onReorder }: SortableListProps) {
  const [status, setStatus] = React.useState("");
  const [initialOrder] = React.useState(() => items.map((item) => item.id));
  const labels = new Map(items.map((item) => [item.id, item.label]));

  const list = usePrimitive(sortableList, {
    defaultValue: initialOrder,
    onValueChange: (value) => onReorder?.(value),
    labelOf: (id) => labels.get(id),
    onAnnounce: setStatus,
  });
  const order = list.api.reorder.order(list.state);

  const root = usePart(
    list,
    "root",
    {},
    {
      "aria-label": label,
      className: "flex flex-col gap-1.5",
      children: order.map((id) => <SortableItem key={id} id={id} label={labels.get(id) ?? id} />),
    },
    "ul",
  );

  return (
    <div className="flex max-w-sm flex-col gap-2">
      {root}
      {/* <output> は、そのままで role="status" として読み上げられる。 */}
      <output className="min-h-5 text-sm text-muted-foreground">{status}</output>
    </div>
  );
}

export { SortableList, type SortableListItem, type SortableListProps };
