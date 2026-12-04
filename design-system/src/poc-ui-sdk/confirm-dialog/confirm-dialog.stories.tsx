import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { buttonVariants } from "../../components/button/button";
import { ConfirmDialog, ConfirmHost, useConfirm } from "./confirm-dialog";

/**
 * PoC: UI SDK で新しく作った、確認のダイアログ。
 * play の確かめは、利用者から見た振る舞い（開く・フォーカス・キーボード・読み上げの名前）だけにする。
 * axe は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "PoC（UI SDK）/ConfirmDialog",
  component: ConfirmDialog,
  args: {
    trigger: "項目を削除",
    title: "この項目を削除しますか？",
    description: "削除すると、元に戻せません。",
    confirmLabel: "削除する",
    onConfirm: fn(),
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 開くと、やめるボタンにフォーカスが入る。Tab キーはダイアログの中を回り、Esc キーで閉じて、開いたボタンに戻る。 */
export const Default: Story = {
  name: "ふつう",
  play: async ({ canvas, args }) => {
    const trigger = canvas.getByRole("button", { name: "項目を削除" });
    await userEvent.click(trigger);

    const dialog = await canvas.findByRole("alertdialog", { name: "この項目を削除しますか？" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription("削除すると、元に戻せません。");
    // 画面の中央に出る（左右の空きが同じ）。
    const rect = dialog.getBoundingClientRect();
    await expect(Math.abs(rect.left - (window.innerWidth - rect.right))).toBeLessThanOrEqual(1);
    await expect(Math.abs(rect.top - (window.innerHeight - rect.bottom))).toBeLessThanOrEqual(1);

    const cancel = canvas.getByRole("button", { name: "やめる" });
    const confirm = canvas.getByRole("button", { name: "削除する" });
    await waitFor(() => expect(cancel).toHaveFocus());

    // Tab キーは、ダイアログの中の 2 つのボタンを回る（外に出ない）。
    await userEvent.tab();
    await expect(confirm).toHaveFocus();
    await userEvent.tab();
    await expect(cancel).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("alertdialog")).toBeNull());
    await expect(trigger).toHaveFocus();
    await expect(args.onConfirm).not.toHaveBeenCalled();
  },
};

/** 同意すると閉じて、`onConfirm` が 1 回だけ呼ばれる。やめると呼ばれない。 */
export const Confirm: Story = {
  name: "同意する・やめる",
  play: async ({ canvas, args }) => {
    const trigger = canvas.getByRole("button", { name: "項目を削除" });

    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole("button", { name: "やめる" }));
    await waitFor(() => expect(canvas.queryByRole("alertdialog")).toBeNull());
    await expect(args.onConfirm).not.toHaveBeenCalled();

    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole("button", { name: "削除する" }));
    await waitFor(() => expect(canvas.queryByRole("alertdialog")).toBeNull());
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};

/** ダイアログの外を押しても閉じない（答えるまで、外は操作できない）。 */
export const OutsidePress: Story = {
  name: "外を押しても閉じない",
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "項目を削除" }));
    const dialog = await canvas.findByRole("alertdialog");
    await userEvent.pointer({ keys: "[MouseLeft]", target: document.body, coords: { x: 5, y: 5 } });
    await expect(dialog).toBeVisible();
  },
};

const items = ["資料の確認", "見積もりの作成", "会場の予約"];

function ItemList() {
  const confirm = useConfirm();
  const [rest, setRest] = React.useState(items);

  async function remove(item: string) {
    const yes = await confirm({
      title: `「${item}」を削除しますか？`,
      description: "削除すると、元に戻せません。",
      confirmLabel: "削除する",
    });
    if (yes) setRest((list) => list.filter((name) => name !== item));
  }

  return (
    <>
      <ul aria-label="項目" className="m-0 flex list-none flex-col gap-2 p-0">
        {rest.map((item) => (
          <li key={item} className="flex items-center justify-between gap-4 text-base text-fg">
            {item}
            <button
              type="button"
              className={buttonVariants({ variant: "quiet", size: "sm" })}
              aria-label={`「${item}」を削除`}
              onClick={() => void remove(item)}
            >
              削除
            </button>
          </li>
        ))}
      </ul>
      <ConfirmHost confirm={confirm} />
    </>
  );
}

/**
 * 処理の途中で確かめる（`window.confirm` の置き換え）。一覧のどの行の確認も、1 つのダイアログで受ける。
 * 同意した行だけが消える。
 */
export const FromHandler: Story = {
  name: "処理の途中で確かめる",
  render: () => <ItemList />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "「見積もりの作成」を削除" }));
    await expect(
      await canvas.findByRole("alertdialog", { name: "「見積もりの作成」を削除しますか？" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "やめる" }));
    await waitFor(() => expect(canvas.queryByRole("alertdialog")).toBeNull());
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);

    await userEvent.click(canvas.getByRole("button", { name: "「見積もりの作成」を削除" }));
    await userEvent.click(await canvas.findByRole("button", { name: "削除する" }));
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(2));
    await expect(canvas.queryByText("見積もりの作成")).toBeNull();
  },
};

/** 狭い画面。ボタンは 44px 以上の高さになり、ダイアログは画面の幅に収まる。 */
export const Narrow: Story = {
  name: "狭い画面",
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "項目を削除" }));
    const dialog = await canvas.findByRole("alertdialog");
    const cancel = canvas.getByRole("button", { name: "やめる" });
    await expect(cancel.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const rect = dialog.getBoundingClientRect();
    await expect(rect.left).toBeGreaterThanOrEqual(16);
    await expect(rect.right).toBeLessThanOrEqual(window.innerWidth - 16);
  },
};

/** 暗い表示。開いた状態で、文字と背景のコントラストを axe で確かめる。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "項目を削除" }));
    const dialog = await canvas.findByRole("alertdialog");
    // top layer に出ても、Story の枠（data-theme）の中にあるので、暗い表示のトークンで描かれる。
    const probe = document.createElement("span");
    probe.className = "bg-bg";
    dialog.parentElement!.appendChild(probe);
    const bg = getComputedStyle(probe).backgroundColor;
    probe.remove();
    await expect(getComputedStyle(dialog).backgroundColor).toBe(bg);
  },
};
