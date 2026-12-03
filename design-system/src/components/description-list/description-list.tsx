import * as React from "react";

import { cn } from "../../lib/utils";

/**
 * 1 つのものの項目と値を並べる（`<dl>`）。項目ごとに `DescriptionItem` で包み、中に `DescriptionTerm`（項目の名前）と
 * `DescriptionDetails`（値）を置く。広い画面では名前と値を横に、狭い画面では縦に並べる。
 */
function DescriptionList({ className, ...props }: React.ComponentProps<"dl">) {
  return (
    <dl
      data-slot="description-list"
      className={cn("m-0 flex flex-col border-t border-border", className)}
      {...props}
    />
  );
}

/** 1 つの項目（名前と値の組）。`<dl>` の中で `<div>` で包むのは HTML で許されている。 */
function DescriptionItem({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="description-item"
      className={cn(
        "flex flex-col gap-0.5 border-b border-border py-2 sm:flex-row sm:gap-4",
        className,
      )}
      {...props}
    />
  );
}

/** 項目の名前。弱い色の小さな文字。 */
function DescriptionTerm({ className, ...props }: React.ComponentProps<"dt">) {
  return (
    <dt
      data-slot="description-term"
      className={cn("shrink-0 text-sm text-muted sm:w-32", className)}
      {...props}
    />
  );
}

/** 項目の値。 */
function DescriptionDetails({ className, ...props }: React.ComponentProps<"dd">) {
  return (
    <dd
      data-slot="description-details"
      className={cn("m-0 min-w-0 text-base text-fg", className)}
      {...props}
    />
  );
}

export { DescriptionList, DescriptionItem, DescriptionTerm, DescriptionDetails };
