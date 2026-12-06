import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Combobox } from "./combobox";

// PoC（問い 7）: エージェントに Combobox を 6 回作らせたとき、どの成果物にも同じものを当てた、受入条件の確かめ。
// 部品の作りには寄らず、役割と名前だけで探す。作ったエージェントには見せていない。
const items = [
  { value: "dev", label: "開発の係" },
  { value: "devsup", label: "開発支援の係" },
  { value: "sales", label: "営業の係" },
  { value: "admin", label: "総務の係" },
];

const meta = {
  title: "PoC（UI SDK）/Combobox（受入条件）",
  component: Combobox,
  args: { label: "担当", items, onValueChange: fn() },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);
const closed = (canvasElement: HTMLElement) =>
  waitFor(() => expect(page(canvasElement).queryByRole("listbox")).toBeNull());

export const A1Name: Story = {
  name: "1 欄の名前",
  play: async ({ canvasElement }) => {
    const input = page(canvasElement).getByRole("combobox", { name: "担当" });
    await expect(input.tagName).toBe("INPUT");
  },
};

export const A2Filter: Story = {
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

export const A3Keyboard: Story = {
  name: "3 キーボードで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "営業");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(1));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(1));
    await expect(args.onValueChange).toHaveBeenCalledWith("sales");
    await waitFor(() => expect(input).toHaveValue("営業の係"));
    await closed(canvasElement);
  },
};

export const A4Mouse: Story = {
  name: "4 マウスで選ぶ",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "総務");
    await userEvent.click(await body.findByRole("option", { name: "総務の係" }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(1));
    await expect(args.onValueChange).toHaveBeenCalledWith("admin");
    await waitFor(() => expect(input).toHaveValue("総務の係"));
    await closed(canvasElement);
  },
};

export const A5Escape: Story = {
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

export const A6Empty: Story = {
  name: "6 当てはまる項目が無い",
  args: { emptyText: "見つかりません" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "zzz");
    await expect(await body.findByText("見つかりません")).toBeVisible();
    await expect(body.queryAllByRole("option")).toHaveLength(0);
  },
};

export const A6EmptyDefault: Story = {
  name: "6 当てはまる項目が無い（既定の文言）",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "zzz");
    await expect(await body.findByText("該当する候補がありません")).toBeVisible();
  },
};

export const A7Disabled: Story = {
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

export const A8Mobile: Story = {
  name: "8 狭い画面",
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const input = body.getByRole("combobox", { name: "担当" });
    await expect(input.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(getComputedStyle(input).fontSize).toBe("16px");
    await userEvent.type(input, "開発");
    const option = await body.findByRole("option", { name: "開発の係" });
    await expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(getComputedStyle(option).fontSize).toBe("16px");
  },
};

export const A9Controlled: Story = {
  name: "値を親が持つ",
  args: { value: "sales" },
  play: async ({ canvasElement }) => {
    await expect(page(canvasElement).getByRole("combobox", { name: "担当" })).toHaveValue(
      "営業の係",
    );
  },
};

export const A9Dark: Story = {
  name: "9 暗い表示（axe）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.type(body.getByRole("combobox", { name: "担当" }), "の係");
    await waitFor(() => expect(body.getAllByRole("option")).toHaveLength(4));
  },
};
