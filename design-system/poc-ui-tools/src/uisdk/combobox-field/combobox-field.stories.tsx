import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { ComboboxField } from "./combobox-field";

const items = [
  { value: "dev", label: "開発の係" },
  { value: "devsup", label: "開発支援の係" },
  { value: "sales", label: "営業の係" },
  { value: "admin", label: "総務の係" },
];

const meta = {
  title: "ui-sdk/コンボボックス",
  component: ComboboxField,
  args: { label: "担当", items, placeholder: "名前で探す", onValueChange: fn() },
} satisfies Meta<typeof ComboboxField>;

export default meta;
type Story = StoryObj<typeof meta>;

// 候補はページの最前面の層に出るので、枠の中ではなくページ全体から探す。
const page = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);
const field = (canvasElement: HTMLElement) =>
  page(canvasElement).getByRole("combobox", { name: "担当" });
const expectClosed = (canvasElement: HTMLElement) =>
  waitFor(() => expect(page(canvasElement).queryByRole("listbox"), "候補が閉じている").toBeNull());

export const Default: Story = {
  name: "ふつう",
  play: async ({ canvasElement }) => {
    const input = field(canvasElement);
    await expect(input.tagName, "欄は input").toBe("INPUT");
    await expect(page(canvasElement).getByText("担当"), "ラベルが見える").toBeVisible();
    await expect(input, "何も選んでいない").toHaveValue("");
    await expect(page(canvasElement).queryByRole("listbox"), "最初は閉じている").toBeNull();
  },
};

export const Filter: Story = {
  name: "絞り込む",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(field(canvasElement), "開発");
    const listbox = await body.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());
    await waitFor(() =>
      expect(body.getAllByRole("option"), "打った文字を含む項目だけ").toHaveLength(2),
    );
    await expect(body.getByRole("option", { name: "開発の係" })).toBeVisible();
    await expect(body.getByRole("option", { name: "開発支援の係" })).toBeVisible();
    await expect(
      body.getByRole("combobox", { name: "担当" }),
      "開いている間も同じ名前で見つかる",
    ).toHaveAttribute("aria-expanded", "true");
  },
};

export const SelectWithKeyboard: Story = {
  name: "キーボードで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = field(canvasElement);
    await userEvent.type(input, "営業");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(1));
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(input, "↓ キーで候補に移る").toHaveAttribute(
        "aria-activedescendant",
        body.getByRole("option", { name: "営業の係" }).id,
      ),
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onValueChange, "選ぶと 1 回呼ばれる").toHaveBeenCalledTimes(1));
    await expect(args.onValueChange).toHaveBeenCalledWith("sales");
    await waitFor(() => expect(input, "欄に選んだ項目の文言が入る").toHaveValue("営業の係"));
    await expectClosed(canvasElement);
    await expect(input, "フォーカスは欄に残る").toHaveFocus();
  },
};

export const SelectWithMouse: Story = {
  name: "マウスで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = field(canvasElement);
    await userEvent.type(input, "総務");
    const option = await body.findByRole("option", { name: "総務の係" });
    await waitFor(() => expect(option).toBeVisible());
    await userEvent.click(option);
    await waitFor(() => expect(args.onValueChange, "選ぶと 1 回呼ばれる").toHaveBeenCalledTimes(1));
    await expect(args.onValueChange).toHaveBeenCalledWith("admin");
    await waitFor(() => expect(input, "欄に選んだ項目の文言が入る").toHaveValue("総務の係"));
    await expectClosed(canvasElement);
  },
};

export const CloseWithEscape: Story = {
  name: "Esc で閉じる",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = field(canvasElement);
    await userEvent.type(input, "開発");
    await body.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    await expect(input, "フォーカスは欄に残る").toHaveFocus();
    await expect(args.onValueChange, "選んでいないので呼ばれない").not.toHaveBeenCalled();
  },
};

export const Empty: Story = {
  name: "当てはまる項目が無い",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(field(canvasElement), "zzz");
    const message = await body.findByText("該当する候補がありません");
    await waitFor(() => expect(message, "既定の文言が見える").toBeVisible());
    await expect(body.queryAllByRole("option"), "項目は 1 つも出ない").toHaveLength(0);
  },
};

export const EmptyWithCustomText: Story = {
  name: "当てはまる項目が無い（文言を変える）",
  args: { emptyText: "見つかりません" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(field(canvasElement), "zzz");
    const message = await body.findByText("見つかりません");
    await waitFor(() => expect(message, "渡した文言が見える").toBeVisible());
  },
};

export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true, value: "dev" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const input = field(canvasElement);
    await expect(input, "欄が押せない").toBeDisabled();
    input.focus();
    await expect(input, "フォーカスが入らない").not.toHaveFocus();
    await userEvent.keyboard("営業{ArrowDown}");
    await expect(input, "打っても変わらない").toHaveValue("開発の係");
    await expect(
      body.getByRole("button", { name: "担当の候補を開く" }),
      "開くボタンも押せない",
    ).toBeDisabled();
    await expect(body.queryByRole("listbox"), "候補が開かない").toBeNull();
  },
};

export const WithValue: Story = {
  name: "値を親が持つ",
  args: { value: "sales" },
  render: function Controlled(args) {
    const [value, setValue] = useState(args.value ?? null);
    return (
      <ComboboxField
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          args.onValueChange?.(next);
        }}
      />
    );
  },
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = field(canvasElement);
    await expect(input, "渡した値の文言が入っている").toHaveValue("営業の係");
    await userEvent.clear(input);
    await userEvent.type(input, "総務");
    await userEvent.click(await body.findByRole("option", { name: "総務の係" }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("admin"));
    await waitFor(() => expect(input).toHaveValue("総務の係"));
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(field(canvasElement), "の係");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(4));
    await waitFor(() => expect(body.getByRole("listbox"), "候補を開いたまま").toBeVisible());
  },
};
