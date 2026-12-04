import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { ComboboxField } from "./combobox-field";

const items = [
  { value: "dev", label: "開発の係" },
  { value: "sales", label: "営業の係" },
  { value: "support", label: "問い合わせの係" },
  { value: "accounting", label: "経理の係" },
];

const meta = {
  title: "Base UI/コンボボックス",
  component: ComboboxField,
  args: {
    label: "担当",
    items,
    placeholder: "名前で探す",
    onValueChange: fn(),
  },
} satisfies Meta<typeof ComboboxField>;
export default meta;
type Story = StoryObj<typeof meta>;

// 候補の一覧は body の直下（ポータル）に出るので、body から探す。
function screenOf(canvasElement: HTMLElement) {
  return within(canvasElement.ownerDocument.body);
}

function optionLabels(screen: ReturnType<typeof within>) {
  return screen.getAllByRole("option").map((option: HTMLElement) => option.textContent);
}

export const Default: Story = {
  name: "ふつう（マウスで選ぶ）",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input.tagName).toBe("INPUT");
    await expect(input).toHaveValue("");

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox).toBeVisible());
    await expect(optionLabels(screen)).toEqual([
      "開発の係",
      "営業の係",
      "問い合わせの係",
      "経理の係",
    ]);
    // 候補が開いている間も、同じ名前で見つかる。
    await expect(screen.getByRole("combobox", { name: "担当" })).toBe(input);

    await userEvent.click(screen.getByRole("option", { name: "営業の係" }));
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("sales");
    await expect(input).toHaveValue("営業の係");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  },
};

export const Filtering: Story = {
  name: "絞り込む",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "い");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox).toBeVisible());
    await waitFor(() => expect(optionLabels(screen)).toEqual(["問い合わせの係"]));
    await expect(screen.getByRole("combobox", { name: "担当" })).toBe(input);
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const Keyboard: Story = {
  name: "キーボードで選ぶ",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "営");
    await waitFor(() => expect(optionLabels(screen)).toEqual(["営業の係"]));
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith("sales");
    await expect(input).toHaveValue("営業の係");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(input).toHaveFocus();
  },
};

export const Escape: Story = {
  name: "Esc で閉じる",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "開");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox).toBeVisible());

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    await expect(input).toHaveFocus();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const Empty: Story = {
  name: "当てはまる項目が無い",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "倉庫");
    const empty = await screen.findByText("該当する候補がありません");
    await waitFor(() => expect(empty).toBeVisible());
    await expect(screen.queryAllByRole("option")).toHaveLength(0);
  },
};

export const CustomEmptyText: Story = {
  name: "当てはまる項目が無い（文言を渡す）",
  args: { emptyText: "その名前の係はありません" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "倉庫");
    const empty = await screen.findByText("その名前の係はありません");
    await waitFor(() => expect(empty).toBeVisible());
  },
};

export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input).toBeDisabled();

    // 押せない欄はマウスの操作を受けない（pointer-events: none）ので、キーボードで確かめる。
    await expect(getComputedStyle(input).pointerEvents).toBe("none");
    await userEvent.tab();
    await expect(input).not.toHaveFocus();
    await userEvent.keyboard("開");
    await userEvent.keyboard("{ArrowDown}");
    await expect(input).toHaveValue("");
    await expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const WithValue: Story = {
  name: "選んだ値を渡す",
  args: { value: "sales" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await expect(screen.getByRole("combobox", { name: "担当" })).toHaveValue("営業の係");
  },
};

export const Clearing: Story = {
  name: "選んだ値を消す",
  args: { defaultValue: "dev" },
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input).toHaveValue("開発の係");

    await userEvent.clear(input);
    await expect(input).toHaveValue("");
    await expect(args.onValueChange).toHaveBeenCalledTimes(1);
    await expect(args.onValueChange).toHaveBeenCalledWith(null);
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox).toBeVisible());
    await userEvent.keyboard("{ArrowDown}");
    await expect(screen.getByRole("option", { name: "開発の係" })).toHaveAttribute(
      "data-highlighted",
    );
  },
};
