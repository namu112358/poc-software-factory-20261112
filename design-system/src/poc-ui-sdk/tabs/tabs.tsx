"use client";

import {
  Tabs as TabsPrimitive,
  TabsList as TabsListPrimitive,
  TabsPanel,
  TabsTab,
} from "@ui-sdk/react/tabs";
import * as React from "react";

import { cn } from "../../lib/utils";

/** UI SDK は className に関数も受けるが、`cn` でまとめるため文字列だけにする。 */
type WithStringClassName<P> = Omit<P, "className"> & { className?: string };

/**
 * PoC: `components/tabs` と同じタブを、UI SDK（`@ui-sdk/react/tabs`）で作ったもの。
 * 部品の名前（TabsTrigger・TabsContent）は、いまの部品に合わせてある。
 * 矢印キーで移ったタブを選ぶ動きは UI SDK の既定なので、Base UI 版にあった `activateOnFocus` が要らない。
 */
function Tabs({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof TabsPrimitive>>) {
  return <TabsPrimitive className={cn("flex flex-col gap-3", className)} {...props} />;
}

/** タブの列。下に線を引く。読み上げのために、aria-label で何の切り替えかを伝える。 */
function TabsList({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof TabsListPrimitive>>) {
  return <TabsListPrimitive className={cn("flex border-b border-border", className)} {...props} />;
}

/** 1 つのタブ。選ばれているときは下線が出る。件数は `TabsCount` を子に置く。 */
function TabsTrigger({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof TabsTab>>) {
  return (
    <TabsTab
      className={cn(
        "-mb-px inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3.5 py-2 text-base text-fg-2",
        "hover:bg-hover",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
        "aria-selected:border-brand aria-selected:font-semibold aria-selected:text-fg",
        "data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:hover:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

/** タブに添える件数。タブの名前の読み上げに含まれる（「未対応 3」）。 */
function TabsCount({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="tabs-count"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-err px-1.5 text-xs font-bold text-brand-fg",
        className,
      )}
      {...props}
    />
  );
}

/** タブの中身。`value` が対応するタブと同じものを表示する。 */
function TabsContent({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof TabsPanel>>) {
  return (
    <TabsPanel
      className={cn(
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        // 切り替えの動きは付けないので、閉じていく中身はすぐ隠す（新旧の中身が同時に見えないように）。
        "data-ending-style:hidden",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsCount, TabsContent };
