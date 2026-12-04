import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { Combobox } from "./combobox";

/**
 * PoC: UI SDK で新しく作った、打って絞り込める選択の欄。
 * play の確かめは、利用者から見た振る舞い（打つ・キーボード・マウス・読み上げの名前）だけにする。
 * axe は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "PoC（UI SDK）/Combobox",
  component: Combobox,
  args: {
    label: "担当の班",
    items: [
      { value: "dev1", label: "開発 1 班" },
      { value: "dev2", label: "開発 2 班" },
      { value: "sales", label: "営業班" },
      { value: "support", label: "問い合わせ班" },
    ],
    placeholder: "班の名前で探す",
    onValueChange: fn(),
  },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 打つと候補が絞られ、↓ キーで候補に移り、Enter キーで選べる。選ぶと欄に名前が入り、候補が閉じる。 */
export const Default: Story = {
  name: "ふつう",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await expect(canvas.queryByRole("listbox")).toBeNull();

    await userEvent.type(input, "開発");
    await expect(await canvas.findByRole("listbox")).toBeVisible();
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(2));
    await expect(canvas.getByRole("option", { name: "開発 1 班" })).toBeVisible();
    await expect(canvas.getByRole("option", { name: "開発 2 班" })).toBeVisible();
    await expect(canvas.queryByRole("option", { name: "営業班" })).toBeNull();

    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    // フォーカスは欄に残り、いま指している候補は aria-activedescendant で伝わる。
    await expect(input).toHaveFocus();
    await expect(input).toHaveAttribute(
      "aria-activedescendant",
      canvas.getByRole("option", { name: "開発 2 班" }).id,
    );
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(canvas.queryByRole("listbox")).toBeNull());
    await expect(input).toHaveValue("開発 2 班");
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("dev2");
  },
};

/** 候補をマウスで押しても選べる。 */
export const Mouse: Story = {
  name: "マウスで選ぶ",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await userEvent.type(input, "班");
    await userEvent.click(await canvas.findByRole("option", { name: "営業班" }));

    await waitFor(() => expect(canvas.queryByRole("listbox")).toBeNull());
    await expect(input).toHaveValue("営業班");
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("sales");
  },
};

/** Esc キーで候補が閉じる。フォーカスは欄に残り、何も選ばれない。 */
export const Escape: Story = {
  name: "Esc キーで閉じる",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await userEvent.type(input, "開発");
    await expect(await canvas.findByRole("listbox")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("listbox")).toBeNull());
    await expect(input).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** 当てはまる候補が無いとき、その旨の文言が出る。 */
export const Empty: Story = {
  name: "当てはまる候補が無い",
  play: async ({ canvas }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await userEvent.type(input, "経理");
    await expect(await canvas.findByText("該当する候補がありません")).toBeVisible();
    await expect(canvas.queryAllByRole("option")).toHaveLength(0);
  },
};

function ControlledExample(props: React.ComponentProps<typeof Combobox>) {
  const [value, setValue] = React.useState<string | null>("sales");
  return (
    <div className="flex flex-col gap-2">
      <Combobox
        {...props}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          props.onValueChange?.(next);
        }}
      />
      <output className="text-sm text-fg-2">選んだ値: {value ?? "なし"}</output>
    </div>
  );
}

/** 値を外で持つ使い方。はじめから選んである項目の名前が欄に入り、欄の文字を消すと未選択（`null`）になる。 */
export const Controlled: Story = {
  name: "選んである（値を外で持つ）",
  render: (args) => <ControlledExample {...args} />,
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await expect(input).toHaveValue("営業班");

    await userEvent.clear(input);
    await userEvent.tab();
    await waitFor(() => expect(canvas.getByText("選んだ値: なし")).toBeVisible());
    await expect(args.onValueChange).toHaveBeenLastCalledWith(null);
  },
};

/** 押せない欄。打てず、候補も開かない。 */
export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvas }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await expect(input).toBeDisabled();
    await userEvent.type(input, "開発");
    await userEvent.click(input);
    await expect(input).toHaveValue("");
    await expect(canvas.queryByRole("listbox")).toBeNull();
  },
};

/** 狭い画面。欄と候補の項目は 44px 以上の高さ・文字 16px になる。 */
export const Narrow: Story = {
  name: "狭い画面",
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await expect(input.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(getComputedStyle(input).fontSize).toBe("16px");

    await userEvent.type(input, "班");
    const option = await canvas.findByRole("option", { name: "営業班" });
    await expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(getComputedStyle(option).fontSize).toBe("16px");
  },
};

/** 暗い表示。候補を開いた状態で、文字と背景のコントラストを axe で確かめる。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  args: { defaultValue: "dev1" },
  play: async ({ canvas }) => {
    const input = canvas.getByRole("combobox", { name: "担当の班" });
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");
    const listbox = await canvas.findByRole("listbox");
    await expect(canvas.getByRole("option", { name: "開発 1 班" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // top layer に出ても、Story の枠（data-theme）の中にあるので、暗い表示のトークンで描かれる。
    const popup = listbox.closest('[data-slot="combobox-content"]')!;
    const probe = document.createElement("span");
    probe.className = "bg-bg";
    popup.parentElement!.appendChild(probe);
    const bg = getComputedStyle(probe).backgroundColor;
    probe.remove();
    await expect(getComputedStyle(popup).backgroundColor).toBe(bg);
    await expect(getComputedStyle(input).backgroundColor).toBe(bg);
  },
};
