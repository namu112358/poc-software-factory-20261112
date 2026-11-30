import * as React from "react";

import { cn } from "../../lib/utils";

/**
 * 文の中に置く、小さな選択欄（ブラウザ標準の `<select>`）。名前は持たないので、文ごと `<label>` で包んで名前にする
 * （「担当者を [選ぶ欄] に」）。選択肢は子に `<option>` で渡す。
 */
function InlineSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="inline-select"
      className={cn(
        "inline-block min-h-7.5 max-w-full rounded-md border border-border-strong bg-bg px-2 py-0.5 align-middle text-sm text-fg",
        // 狭い画面（指で押す）では 44px 以上・文字 16px。
        "max-sm:min-h-11 max-sm:text-lg",
        "focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { InlineSelect };
