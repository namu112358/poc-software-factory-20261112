import { Toggle } from "@base-ui/react/toggle";
import { buttonVariants } from "@base/ui/button";
import { GripVerticalIcon } from "lucide-react";
import { useLayoutEffect, useReducer, useRef } from "react";
import type { ActionDispatch, FocusEvent, KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export type SortableListItem = {
  id: string;
  label: string;
};

export type SortableListProps = {
  /** 一覧の読み上げの名前。 */
  label: string;
  /** はじめの並び。その後の並びは、部品が自分で持つ。 */
  items: SortableListItem[];
  /** 並べ替えを確定したとき、新しい並びの id で 1 回呼ばれる。 */
  onReorder?: (ids: string[]) => void;
};

type State = {
  order: SortableListItem[];
  /** つかんでいる項目と、つかむ前の並び（やめたときに、ここへ戻す）。 */
  grabbed: { id: string; before: SortableListItem[] } | null;
  /** 読み上げへの知らせ。 */
  message: string;
};

type Action =
  | { type: "grab" | "drop" | "cancel"; item: SortableListItem }
  | { type: "move"; item: SortableListItem; to: number };

function isSameOrder(a: SortableListItem[], b: SortableListItem[]): boolean {
  return a.length === b.length && a.every((item, index) => item.id === b[index]?.id);
}

function positionOf(order: SortableListItem[], item: SortableListItem): number {
  return order.findIndex((entry) => entry.id === item.id) + 1;
}

/** つかんでいる間に、並びが変わったか。 */
function hasMoved(state: State): boolean {
  return state.grabbed !== null && !isSameOrder(state.order, state.grabbed.before);
}

function reduce(state: State, action: Action): State {
  const { item } = action;
  const position = positionOf(state.order, item);
  switch (action.type) {
    case "grab":
      return {
        ...state,
        grabbed: { id: item.id, before: state.order },
        message: `${item.label} をつかみました。${position} 番目。上下の矢印キーで動かし、Space キーか Enter キーで置きます。Esc キーでやめます。`,
      };
    case "move": {
      const order = state.order.filter((entry) => entry.id !== item.id);
      order.splice(action.to, 0, item);
      return { ...state, order, message: `${item.label}、${action.to + 1} 番目` };
    }
    case "drop":
      return {
        ...state,
        grabbed: null,
        message: hasMoved(state)
          ? `${item.label} を ${position} 番目に置きました。`
          : `${item.label} を置きました。並びは変わっていません。`,
      };
    case "cancel":
      return {
        order: state.grabbed?.before ?? state.order,
        grabbed: null,
        message: `${item.label} の並べ替えをやめました。もとの並びに戻しました。`,
      };
    default:
      return state;
  }
}

/**
 * 並びを変えると、項目の要素が置き直されてフォーカスが外れることがある。
 * 並びを変える前に「フォーカスを置く先」を覚え、描いた直後に戻す。
 */
function useFocusAfterReorder(order: SortableListItem[]) {
  const target = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const element = target.current;
    if (element === null) {
      return;
    }
    if (element.isConnected && element.ownerDocument.activeElement !== element) {
      element.focus();
    }
    target.current = null;
  }, [order]);
  return target;
}

type HandleEvents = {
  onPressedChange: (item: SortableListItem, pressed: boolean) => void;
  onKeyDown: (item: SortableListItem, event: KeyboardEvent<HTMLButtonElement>) => void;
  onBlur: (item: SortableListItem, event: FocusEvent<HTMLButtonElement>) => void;
};

function useHandleEvents(
  state: State,
  dispatch: ActionDispatch<[Action]>,
  onReorder: SortableListProps["onReorder"],
): HandleEvents {
  const focusTargetRef = useFocusAfterReorder(state.order);

  function cancel(item: SortableListItem, focusAfter: HTMLElement | null) {
    if (hasMoved(state)) {
      focusTargetRef.current = focusAfter;
    }
    dispatch({ type: "cancel", item });
  }

  return {
    onPressedChange(item, pressed) {
      if (pressed) {
        dispatch({ type: "grab", item });
      } else if (state.grabbed?.id === item.id) {
        if (hasMoved(state)) {
          onReorder?.(state.order.map((entry) => entry.id));
        }
        dispatch({ type: "drop", item });
      }
    },
    onKeyDown(item, event) {
      if (state.grabbed?.id !== item.id) {
        return;
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        // つかんでいる間は、矢印キーでページが動かないようにする。
        event.preventDefault();
        const to = positionOf(state.order, item) - 1 + (event.key === "ArrowUp" ? -1 : 1);
        if (to >= 0 && to < state.order.length) {
          focusTargetRef.current = event.currentTarget;
          dispatch({ type: "move", item, to });
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancel(item, event.currentTarget);
      }
    },
    onBlur(item, event) {
      // 並べ替えで要素が置き直された間のフォーカス外れは、利用者の操作ではないので無視する。
      if (state.grabbed?.id === item.id && focusTargetRef.current === null) {
        cancel(item, event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null);
      }
    },
  };
}

function SortableItem({
  item,
  grabbed,
  events,
}: {
  item: SortableListItem;
  grabbed: boolean;
  events: HandleEvents;
}) {
  return (
    <li
      className={cn(
        "flex items-center gap-2 rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground",
        grabbed && "border-ring bg-muted ring-3 ring-ring/50",
      )}
    >
      <Toggle
        aria-label={`${item.label} を並べ替える`}
        pressed={grabbed}
        onPressedChange={(pressed) => {
          events.onPressedChange(item, pressed);
        }}
        onKeyDown={(event) => {
          events.onKeyDown(item, event);
        }}
        onBlur={(event) => {
          events.onBlur(item, event);
        }}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "cursor-grab aria-pressed:bg-primary aria-pressed:text-primary-foreground",
        )}
      >
        <GripVerticalIcon aria-hidden="true" />
      </Toggle>
      <span>{item.label}</span>
    </li>
  );
}

/**
 * 項目の順を、キーボードだけで入れ替えられる一覧。
 * つまみで Space・Enter を押すとつかみ、↑・↓ で動かし、Space・Enter で置く。Esc でやめる。
 */
export function SortableList({ label, items, onReorder }: SortableListProps) {
  const [state, dispatch] = useReducer(reduce, { order: items, grabbed: null, message: "" });
  const events = useHandleEvents(state, dispatch, onReorder);

  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={label} className="flex flex-col gap-1">
        {state.order.map((item) => (
          <SortableItem
            key={item.id}
            item={item}
            grabbed={state.grabbed?.id === item.id}
            events={events}
          />
        ))}
      </ul>
      <output className="block min-h-5text-sm text-muted-foreground">{state.message}</output>
    </div>
  );
}
