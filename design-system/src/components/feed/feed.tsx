import * as React from "react";

import { cn } from "../../lib/utils";

/**
 * 出来事を時間の順に並べる一覧（コメント・変更の履歴など）。`<ul>`（順番に意味があれば `as="ol"`）で描き、
 * 1 件ずつ `FeedItem` で包む。中に `FeedMeta`（だれが・いつ）・`FeedBody`（本文）・`FeedActions`（操作）を置く。
 */
type FeedProps = React.HTMLAttributes<HTMLElement> & {
  /** 起きた順に意味があるときは "ol"。 */
  as?: "ul" | "ol";
};

function Feed({ className, as = "ul", ...props }: FeedProps) {
  const listProps = {
    "data-slot": "feed",
    className: cn("m-0 flex list-none flex-col border-t border-border p-0", className),
    ...props,
  };
  return as === "ol" ? <ol {...listProps} /> : <ul {...listProps} />;
}

/** 1 件の出来事。下に線を引く。 */
function FeedItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="feed-item"
      className={cn("flex flex-col gap-1 border-b border-border py-3", className)}
      {...props}
    />
  );
}

/** だれが・いつ。弱い色の小さな文字。書いた人の名前は `FeedAuthor` で包む。 */
function FeedMeta({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="feed-meta"
      className={cn("flex flex-wrap items-baseline gap-x-2 text-sm text-muted", className)}
      {...props}
    />
  );
}

/** 書いた人・した人の名前。濃く出す。 */
function FeedAuthor({ className, ...props }: React.ComponentProps<"strong">) {
  return (
    <strong data-slot="feed-author" className={cn("font-semibold text-fg", className)} {...props} />
  );
}

/** 本文。改行をそのまま出す。 */
function FeedBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="feed-body"
      className={cn("whitespace-pre-wrap text-base text-fg", className)}
      {...props}
    />
  );
}

/** その出来事への操作（編集・削除など）。小さなボタンを横に並べる。 */
function FeedActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="feed-actions"
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

export { Feed, FeedItem, FeedMeta, FeedAuthor, FeedBody, FeedActions };
