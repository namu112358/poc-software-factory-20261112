import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { useEffect } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { ComboboxField } from "./combobox-field";

const items = [
  { value: "dev", label: "開発の係" },
  { value: "sales", label: "営業の係" },
  { value: "support", label: "問い合わせの係" },
  { value: "account", label: "経理の係" },
];

const meta = {
  title: "Base UI（文書なし）/コンボボックス",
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

/** 候補は欄の外（body の直下）に描かれるので、body から探す。 */
function screenOf(canvasElement: HTMLElement) {
  return within(canvasElement.ownerDocument.body);
}

/**
 * 候補が閉じたことを、欄の `aria-expanded` で確かめる。
 * Storybook のテストは 2 つ目の Story から動きを止める（`animation-play-state: paused`）ので、
 * 閉じる動きが終わらず、閉じた候補の要素が DOM に残る。要素の有無では確かめない。
 */
async function expectClosed(input: HTMLElement, message: string) {
  await waitFor(() => expect(input, message).toHaveAttribute("aria-expanded", "false"));
}

/** 候補は body の直下に描かれるので、暗い表示のクラスを body にも付ける。 */
function DarkBody({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.body.classList.add("dark");
    return () => document.body.classList.remove("dark");
  }, []);
  return children;
}

const withDarkBody: Decorator = (Story) => (
  <DarkBody>
    <Story />
  </DarkBody>
);

export const Default: Story = {
  name: "ふつう",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input.tagName, "欄は入力（input）である").toBe("INPUT");
    await expect(input, "未選択のとき、欄は空である").toHaveValue("");

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "欄を押すと候補の一覧が見える").toBeVisible());
    await expect(
      within(listbox).getAllByRole("option"),
      "絞り込む前は、すべての項目が並ぶ",
    ).toHaveLength(items.length);
    await expect(
      screen.getByRole("combobox", { name: "担当" }),
      "候補が開いている間も、同じ名前で欄が見つかる",
    ).toBe(input);
    await expect(args.onValueChange, "開いただけでは呼ばれない").not.toHaveBeenCalled();
  },
};

export const Filter: Story = {
  name: "絞り込んで、マウスで選ぶ",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "営業");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() =>
      expect(
        within(listbox).getAllByRole("option"),
        "打った文字を含む項目だけに絞られる",
      ).toHaveLength(1),
    );
    const option = within(listbox).getByRole("option", { name: "営業の係" });
    await waitFor(() => expect(option, "絞り込んだ項目が見える").toBeVisible());

    await userEvent.click(option);
    await expectClosed(input, "選ぶと候補が閉じる");
    await expect(input, "欄に選んだ項目の名前が入る").toHaveValue("営業の係");
    await expect(args.onValueChange, "選ぶと 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onValueChange, "選んだ項目の value で呼ばれる").toHaveBeenCalledWith("sales");
  },
};

export const Keyboard: Story = {
  name: "キーボードで選ぶ",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "係");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() =>
      expect(within(listbox).getAllByRole("option"), "候補の一覧が出る").toHaveLength(items.length),
    );

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    await expectClosed(input, "Enter で選ぶと候補が閉じる");
    await expect(input, "欄に選んだ項目の名前が入る").toHaveValue("営業の係");
    await expect(input, "フォーカスは欄に残る").toHaveFocus();
    await expect(args.onValueChange, "選ぶと 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onValueChange, "選んだ項目の value で呼ばれる").toHaveBeenCalledWith("sales");
  },
};

export const Escape: Story = {
  name: "Esc で閉じる",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());

    await userEvent.keyboard("{Escape}");
    await expectClosed(input, "Esc で候補が閉じる");
    await expect(input, "フォーカスは欄に残る").toHaveFocus();
    await expect(args.onValueChange, "Esc では呼ばれない").not.toHaveBeenCalled();
  },
};

export const Empty: Story = {
  name: "当てはまる項目が無い",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.type(input, "倉庫");
    const empty = await screen.findByText("該当する候補がありません");
    await waitFor(() => expect(empty, "当てはまる項目が無いことが見える").toBeVisible());
    await expect(screen.queryAllByRole("option"), "項目は 1 つも出ない").toHaveLength(0);
    await expect(args.onValueChange, "選んでいないので呼ばれない").not.toHaveBeenCalled();
  },
};

export const Selected: Story = {
  name: "選んである",
  args: { value: "dev" },
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input, "渡した value の項目の名前が欄に入っている").toHaveValue("開発の係");

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() =>
      expect(
        within(listbox).getAllByRole("option"),
        "選んであっても、開いたときはすべての項目が並ぶ",
      ).toHaveLength(items.length),
    );
    await expect(
      within(listbox).getByRole("option", { name: "開発の係" }),
      "選んである項目に印が付く",
    ).toHaveAttribute("aria-selected", "true");

    await userEvent.clear(input);
    await waitFor(() =>
      expect(args.onValueChange, "欄の文字を消すと、未選択（null）で呼ばれる").toHaveBeenCalledWith(
        null,
      ),
    );
  },
};

export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input, "欄は押せない").toBeDisabled();

    await userEvent.click(input, { pointerEventsCheck: 0 });
    await userEvent.type(input, "営業", { pointerEventsCheck: 0 });
    await expect(input, "打っても文字が入らない").toHaveValue("");
    await expect(screen.queryByRole("listbox"), "候補が開かない").not.toBeInTheDocument();
    await expect(args.onValueChange, "呼ばれない").not.toHaveBeenCalled();
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  decorators: [withDarkBody],
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });

    await userEvent.click(input);
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "暗い表示でも候補の一覧が見える").toBeVisible());
    await expect(listbox.closest(".dark"), "候補の一覧も暗い表示の中に描かれる").not.toBeNull();
  },
};
