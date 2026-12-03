import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "../../lib/utils";

const buttonVariants = cva(
  [
    "inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-md border font-medium",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    // 狭い画面（指で押す）では、どの大きさでも 44px 以上・文字 16px にする。
    "max-sm:min-h-11 max-sm:min-w-11 max-sm:text-lg",
  ],
  {
    variants: {
      variant: {
        /** 画面でいちばん大事な操作。1 つの区切りに 1 つだけ。 */
        primary:
          "border-brand bg-brand text-brand-fg hover:brightness-95 disabled:hover:brightness-100",
        /** ふつうの操作。 */
        secondary: "border-border-strong bg-bg text-fg hover:bg-hover disabled:hover:bg-bg",
        /** 目立たせない操作（取り消し・詳しく見る など）。 */
        quiet:
          "border-transparent bg-transparent text-link hover:bg-hover disabled:hover:bg-transparent",
      },
      size: {
        md: "min-h-9 px-3.5 text-base",
        sm: "min-h-7.5 px-2.5 text-sm",
        /** 文字の無い、アイコンだけのボタン。aria-label が必須。 */
        icon: "size-9 p-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);

type ButtonBaseProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** true なら <button> を描かず、子の要素（<a> など）にボタンの見た目を付ける。 */
    asChild?: boolean;
  };

/** アイコンだけのボタンは、読み上げのために aria-label を必ず渡す。 */
export type ButtonProps =
  | (ButtonBaseProps & { size?: "md" | "sm" | null })
  | (ButtonBaseProps & { size: "icon"; "aria-label": string });

function Button({
  className,
  variant,
  size,
  asChild = false,
  type,
  ref,
  children,
  ...props
}: ButtonProps) {
  return useRender({
    defaultTagName: "button",
    // asChild のときは、子の要素をそのまま描き、ボタンの見た目と props を重ねる（子の props が優先）。
    render: asChild ? (children as React.ReactElement) : undefined,
    ref,
    props: {
      "data-slot": "button",
      // フォームの中で思わず送信しないよう、<button> の既定は type="button" にする。
      type: asChild ? type : (type ?? "button"),
      className: cn(buttonVariants({ variant, size }), className),
      ...props,
      children: asChild ? undefined : children,
    },
  });
}

export { Button, buttonVariants };
