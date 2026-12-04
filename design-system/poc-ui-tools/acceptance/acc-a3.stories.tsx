import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { ComboboxField } from "./combobox-field";

// PoC: エージェントに作らせた ComboboxField に、どの成果物にも同じものを当てる、受入条件の確かめ。
// 成果物を見る前に書いた（第 2 回の Combobox の確かめから、大きさの条件を外し、開いている間の名前を足した）。
const items = [
  { value: "dev", label: "開発の係" },
  { value: "devsup", label: "開発支援の係" },
  { value: "sales", label: "営業の係" },
  { value: "admin", label: "総務の係" },
];

const meta = {
  title: "共通の確かめ/ComboboxField",
  component: ComboboxField,
  args: { label: "担当", items, onValueChange: fn() },
} satisfies Meta<typeof ComboboxField>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);
const closed = (canvasElement: HTMLElement) =>
  waitFor(() => expect(page(canvasElement).queryByRole("listbox")).toBeNull());

export const C1Name: Story = {
  name: "1 欄の名前",
  play: async ({ canvasElement }) => {
    const input = page(canvasElement).getByRole("combobox", { name: "担当" });
    await expect(input.tagName).toBe("INPUT");
  },
};

export const C1NameWhileOpen: Story = {
  name: "1 開いている間も、同じ名前で見つかる",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "開発");
    await body.findByRole("listbox");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(2));
    await expect(
      body.getByRole("combobox", { name: "担当" }),
      "候補が開いている間も、欄の読み上げの名前がある",
    ).toBeVisible();
  },
};

export const C2Filter: Story = {
  name: "2 打つと絞られる",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "開発");
    await body.findByRole("listbox");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(2));
    await expect(body.getByRole("option", { name: "開発の係" })).toBeVisible();
    await expect(body.getByRole("option", { name: "開発支援の係" })).toBeVisible();
  },
};

export const C3Keyboard: Story = {
  name: "3 キーボードで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "営業");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(1));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(1));
    await expect(args.onValueChange.mock.calls[0][0]).toBe("sales");
    await waitFor(() => expect(input).toHaveValue("営業の係"));
    await closed(canvasElement);
  },
};

export const C4Mouse: Story = {
  name: "4 マウスで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当", hidden: true });
    await userEvent.type(input, "総務");
    await userEvent.click(await body.findByRole("option", { name: "総務の係" }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(1));
    await expect(args.onValueChange.mock.calls[0][0]).toBe("admin");
    await waitFor(() => expect(input).toHaveValue("総務の係"));
    await closed(canvasElement);
  },
};

export const C5Escape: Story = {
  name: "5 Esc で閉じる",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "開発");
    await body.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await closed(canvasElement);
    await expect(input).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const C6Empty: Story = {
  name: "6 当てはまる項目が無い",
  args: { emptyText: "見つかりません" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "zzz");
    await expect(await body.findByText("見つかりません")).toBeVisible();
    await expect(body.queryAllByRole("option")).toHaveLength(0);
  },
};

export const C6EmptyDefault: Story = {
  name: "6 当てはまる項目が無い（既定の文言）",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "zzz");
    await expect(await body.findByText("該当する候補がありません")).toBeVisible();
  },
};

export const C7Disabled: Story = {
  name: "7 押せない",
  args: { disabled: true },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await expect(input).toBeDisabled();
    await userEvent.type(input, "開発");
    await expect(input).toHaveValue("");
    await expect(body.queryByRole("listbox")).toBeNull();
  },
};

export const C8Controlled: Story = {
  name: "8 値を親が持つ",
  args: { value: "sales" },
  play: async ({ canvasElement }) => {
    await expect(page(canvasElement).getByRole("combobox", { name: "担当" })).toHaveValue(
      "営業の係",
    );
  },
};

export const C9Dark: Story = {
  name: "9 暗い表示・開いた状態（axe）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "の係");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(4));
  },
};

export const C9Light: Story = {
  name: "9 明るい表示・開いた状態（axe）",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "の係");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(4));
  },
};
