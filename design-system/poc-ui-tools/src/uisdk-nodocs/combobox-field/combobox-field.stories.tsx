import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { ComboboxField } from "./combobox-field";

const items = [
  { value: "dev", label: "開発の係" },
  { value: "sales", label: "営業の係" },
  { value: "support", label: "問い合わせの係" },
  { value: "account", label: "経理の係" },
];

const meta = {
  title: "ui-sdk（文書なし）/コンボボックス",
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

function screenOf(canvasElement: HTMLElement) {
  return within(canvasElement.ownerDocument.body);
}

export const Default: Story = {
  name: "ふつう（マウスで選ぶ）",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input.tagName, "欄は input である").toBe("INPUT");
    await expect(screen.getByText("担当"), "ラベルが目に見える").toBeVisible();

    await userEvent.type(input, "係");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());
    await expect(
      screen.getByRole("combobox", { name: "担当" }),
      "候補が開いている間も、同じ名前で欄が見つかる",
    ).toBe(input);

    await userEvent.click(screen.getByRole("option", { name: "営業の係" }));
    await expect(args.onValueChange, "選ぶと 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onValueChange, "選んだ項目の value が渡る").toHaveBeenCalledWith("sales");
    await expect(input, "欄に選んだ項目の label が入る").toHaveValue("営業の係");
    await waitFor(() =>
      expect(screen.queryByRole("listbox"), "選ぶと候補が閉じる").not.toBeInTheDocument(),
    );
  },
};

export const Filtering: Story = {
  name: "絞り込む",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "営業");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());
    await waitFor(() =>
      expect(within(listbox).getAllByRole("option"), "打った文字を含む項目だけが残る").toHaveLength(
        1,
      ),
    );
    await expect(
      within(listbox).getByRole("option", { name: "営業の係" }),
      "打った文字を含む項目が見える",
    ).toBeVisible();
    const empty = screen.queryByText("該当する候補がありません");
    if (empty) {
      await expect(empty, "当てはまる項目があるとき、無いことの文言は見えない").not.toBeVisible();
    }
    await expect(
      screen.getByRole("combobox", { name: "担当" }),
      "候補が開いている間も、同じ名前で欄が見つかる",
    ).toBe(input);
  },
};

export const Keyboard: Story = {
  name: "キーボードで選ぶ",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "開発");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await expect(args.onValueChange, "選ぶと 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onValueChange, "選んだ項目の value が渡る").toHaveBeenCalledWith("dev");
    await expect(input, "欄に選んだ項目の label が入る").toHaveValue("開発の係");
    await waitFor(() =>
      expect(screen.queryByRole("listbox"), "選ぶと候補が閉じる").not.toBeInTheDocument(),
    );
  },
};

export const Escape: Story = {
  name: "Esc キーで閉じる",
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "係");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("listbox"), "Esc キーで候補が閉じる").not.toBeInTheDocument(),
    );
    await expect(input, "フォーカスは欄に残る").toHaveFocus();
    await expect(args.onValueChange, "Esc キーでは呼ばれない").not.toHaveBeenCalled();
  },
};

export const NoMatch: Story = {
  name: "当てはまる項目が無い",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "倉庫");
    const empty = await screen.findByText("該当する候補がありません");
    await waitFor(() => expect(empty, "当てはまる項目が無いことの文言が見える").toBeVisible());
    await expect(screen.queryByRole("option"), "候補は 1 つも出ない").not.toBeInTheDocument();
  },
};

export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await expect(input, "欄が押せない").toBeDisabled();
    await userEvent.type(input, "係");
    await expect(input, "欄に打てない").toHaveValue("");
    await expect(screen.queryByRole("listbox"), "候補が開かない").not.toBeInTheDocument();
    await expect(args.onValueChange, "呼ばれない").not.toHaveBeenCalled();
  },
};

export const WithValue: Story = {
  name: "選んだ値を渡す",
  args: { value: "sales" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await expect(
      screen.getByRole("combobox", { name: "担当" }),
      "欄に、渡した value の項目の label が入っている",
    ).toHaveValue("営業の係");
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const input = screen.getByRole("combobox", { name: "担当" });
    await userEvent.type(input, "係");
    const listbox = await screen.findByRole("listbox");
    await waitFor(() => expect(listbox, "候補の一覧が見える").toBeVisible());
    await expect(
      within(listbox).getAllByRole("option"),
      "打った文字を含む項目がすべて出る",
    ).toHaveLength(4);
  },
};
