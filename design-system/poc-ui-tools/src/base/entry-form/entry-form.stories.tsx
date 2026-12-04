import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { EntryForm } from "./entry-form";

const meta = {
  title: "Base UI/入力のフォーム",
  component: EntryForm,
  args: { onSubmit: fn() },
} satisfies Meta<typeof EntryForm>;
export default meta;
type Story = StoryObj<typeof meta>;

type Screen = ReturnType<typeof within>;

const ERRORS = [
  "件名を入力してください",
  "種別を選んでください",
  "期日を選んでください",
  "内容を確かめてから送信してください",
];

// 選択とカレンダーは body の直下に描かれるので、body から探す。
function screenOf(canvasElement: HTMLElement): Screen {
  return within(canvasElement.ownerDocument.body);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateParts(date: Date): string[] {
  return [String(date.getFullYear()), pad(date.getMonth() + 1), pad(date.getDate())];
}

function isFocusInside(element: HTMLElement): boolean {
  return element.contains(element.ownerDocument.activeElement);
}

async function submitEmpty(screen: Screen) {
  await userEvent.click(screen.getByRole("button", { name: "送信する" }));
  await screen.findByText("件名を入力してください");
}

async function openSelect(screen: Screen) {
  await userEvent.click(screen.getByRole("combobox", { name: "種別" }));
  const option = await screen.findByRole("option", { name: "相談" });
  // 開く動きの最初のコマは透明なので、見えるまで待つ。
  await waitFor(() => expect(option, "選択肢が見える").toBeVisible());
}

async function openCalendar(screen: Screen) {
  await userEvent.click(screen.getByRole("button", { name: /期日/ }));
  const grid = await screen.findByRole("grid");
  await waitFor(() => expect(grid, "カレンダーが見える").toBeVisible());
  await waitFor(() => expect(isFocusInside(grid), "フォーカスがカレンダーの中にある").toBe(true));
  return grid;
}

export const Empty: Story = {
  name: "何も入れていない",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await expect(screen.getByRole("textbox", { name: "件名" }), "件名の欄がある").toBeVisible();
    const select = screen.getByRole("combobox", { name: "種別" });
    await expect(select, "種別は、選んでいないとき「選んでください」と出る").toHaveTextContent(
      "選んでください",
    );
    const dueDate = screen.getByRole("button", { name: /期日/ });
    await expect(dueDate, "期日は、選んでいないとき「日付を選ぶ」と出る").toHaveTextContent(
      "日付を選ぶ",
    );
    await expect(
      screen.getByRole("checkbox", { name: "内容を確かめました" }),
      "確かめのチェックは入っていない",
    ).not.toBeChecked();
    await expect(
      screen.getByRole("button", { name: "送信する" }),
      "送信のボタンは type=submit",
    ).toHaveAttribute("type", "submit");
  },
};

export const Errors: Story = {
  name: "誤りが出ている",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);

    await expect(args.onSubmit, "誤りがあるときは onSubmit を呼ばない").not.toHaveBeenCalled();
    for (const message of ERRORS) {
      await expect(screen.getByText(message), `「${message}」が見える`).toBeVisible();
    }

    const title = screen.getByRole("textbox", { name: "件名" });
    await expect(title, "件名の欄が aria-invalid になる").toHaveAttribute("aria-invalid", "true");
    await expect(title, "件名の誤りが読み上げの説明に入る").toHaveAccessibleDescription(
      "件名を入力してください",
    );
    await expect(title, "フォーカスは誤りのある最初の欄（件名）に移る").toHaveFocus();

    const select = screen.getByRole("combobox", { name: "種別" });
    await expect(select, "種別の欄が aria-invalid になる").toHaveAttribute("aria-invalid", "true");
    await expect(select, "種別の誤りが読み上げの説明に入る").toHaveAccessibleDescription(
      "種別を選んでください",
    );
    const dueDate = screen.getByRole("button", { name: /期日/ });
    await expect(dueDate, "期日の欄が aria-invalid になる").toHaveAttribute("aria-invalid", "true");
    await expect(dueDate, "期日の誤りが読み上げの説明に入る").toHaveAccessibleDescription(
      "期日を選んでください",
    );
    const agree = screen.getByRole("checkbox", { name: "内容を確かめました" });
    await expect(agree, "チェックが aria-invalid になる").toHaveAttribute("aria-invalid", "true");
    await expect(agree, "チェックの誤りが読み上げの説明に入る").toHaveAccessibleDescription(
      "内容を確かめてから送信してください",
    );
  },
};

export const ErrorsDark: Story = {
  name: "誤りが出ている（暗い表示）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);
    for (const message of ERRORS) {
      await expect(screen.getByText(message), `「${message}」が見える`).toBeVisible();
    }
  },
};

// 件名: 21 文字では別の誤りになり、20 文字に直すと消える。
async function fixTitle(screen: Screen) {
  const title = screen.getByRole("textbox", { name: "件名" });
  await userEvent.type(title, "あ".repeat(21));
  await expect(
    screen.queryByText("件名を入力してください"),
    "入れると「入力してください」は消える",
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "送信する" }));
  await expect(
    await screen.findByText("件名は 20 文字までで入力してください"),
    "21 文字で送ると長さの誤りが出る",
  ).toBeVisible();
  await expect(title, "フォーカスは件名に移る").toHaveFocus();
  await userEvent.type(title, "{Backspace}");
  await expect(
    screen.queryByText("件名は 20 文字までで入力してください"),
    "20 文字に直すと、送る前に誤りが消える",
  ).not.toBeInTheDocument();
  await expect(title, "件名の aria-invalid が外れる").toHaveAttribute("aria-invalid", "false");
}

async function fixCategory(screen: Screen) {
  await openSelect(screen);
  await userEvent.click(screen.getByRole("option", { name: "報告" }));
  await waitFor(() =>
    expect(
      screen.queryByText("種別を選んでください"),
      "種別を選ぶと誤りが消える",
    ).not.toBeInTheDocument(),
  );
  await waitFor(() =>
    expect(screen.queryByRole("listbox"), "選択肢が閉じる").not.toBeInTheDocument(),
  );
}

// 開いたときにフォーカスの入っている日（今日）を押す。
async function fixDueDate(screen: Screen) {
  const grid = await openCalendar(screen);
  const focused = grid.ownerDocument.activeElement;
  if (!(focused instanceof HTMLElement)) {
    throw new Error("カレンダーの中にフォーカスが無い");
  }
  await userEvent.click(focused);
  await waitFor(() =>
    expect(
      screen.queryByText("期日を選んでください"),
      "期日を選ぶと誤りが消える",
    ).not.toBeInTheDocument(),
  );
  await waitFor(() =>
    expect(screen.queryByRole("grid"), "カレンダーが閉じる").not.toBeInTheDocument(),
  );
}

export const FixErrors: Story = {
  name: "誤りを直すと、その欄の誤りが消える",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);
    await fixTitle(screen);
    await fixCategory(screen);
    await fixDueDate(screen);

    await userEvent.click(screen.getByRole("checkbox", { name: "内容を確かめました" }));
    await expect(
      screen.queryByText("内容を確かめてから送信してください"),
      "チェックを入れると誤りが消える",
    ).not.toBeInTheDocument();

    await expect(args.onSubmit, "ここまで onSubmit は呼ばれていない").not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "送信する" }));
    const today = dateParts(new Date());
    await expect(args.onSubmit, "直して送ると onSubmit が 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onSubmit, "onSubmit に入れた値が渡る").toHaveBeenCalledWith({
      title: "あ".repeat(20),
      category: "report",
      dueDate: today.join("-"),
      agree: true,
    });
  },
};

// 種別: 開いて、矢印キーで「依頼」まで移り、Enter で選ぶ。
async function pickCategoryByKeyboard(screen: Screen) {
  const select = screen.getByRole("combobox", { name: "種別" });
  await expect(select, "次は種別").toHaveFocus();
  await userEvent.keyboard("{Enter}");
  const request = await screen.findByRole("option", { name: "依頼" });
  await waitFor(() => expect(request, "選択肢が見える").toBeVisible());
  for (let count = 0; count < 3 && !request.hasAttribute("data-highlighted"); count += 1) {
    await userEvent.keyboard("{ArrowDown}");
  }
  await expect(request, "矢印キーで「依頼」に移れる").toHaveAttribute("data-highlighted");
  await userEvent.keyboard("{Enter}");
  await waitFor(() =>
    expect(screen.queryByRole("listbox"), "選ぶと選択肢が閉じる").not.toBeInTheDocument(),
  );
  await expect(select, "選んだ種別が出る").toHaveTextContent("依頼");
  await waitFor(() => expect(select, "フォーカスは種別に戻る").toHaveFocus());
}

// 期日: 開くとフォーカスがカレンダーの中（今日）に入り、右の矢印キーで明日に移り、Enter で選ぶ。
async function pickTomorrowByKeyboard(screen: Screen): Promise<string[]> {
  const dueDate = screen.getByRole("button", { name: /期日/ });
  await expect(dueDate, "次は期日").toHaveFocus();
  await userEvent.keyboard("{Enter}");
  const grid = await screen.findByRole("grid");
  await waitFor(() =>
    expect(isFocusInside(grid), "開くとフォーカスがカレンダーの中に入る").toBe(true),
  );
  const today = new Date();
  await expect(grid, "開いたときに出る月は今日の月").toHaveAccessibleName(
    `${today.getFullYear()}年${today.getMonth() + 1}月`,
  );
  const before = grid.ownerDocument.activeElement;
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() =>
    expect(grid.ownerDocument.activeElement, "矢印キーで日を移れる").not.toBe(before),
  );
  await userEvent.keyboard("{Enter}");
  await waitFor(() =>
    expect(screen.queryByRole("grid"), "選ぶとカレンダーが閉じる").not.toBeInTheDocument(),
  );
  const tomorrow = dateParts(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  await expect(dueDate, "選んだ日が 2026/12/15 の形で出る").toHaveTextContent(tomorrow.join("/"));
  await waitFor(() => expect(dueDate, "フォーカスは期日のボタンに戻る").toHaveFocus());
  return tomorrow;
}

export const KeyboardOnly: Story = {
  name: "キーボードだけで最後まで",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);

    // 件名
    await userEvent.tab();
    await expect(screen.getByRole("textbox", { name: "件名" }), "最初は件名").toHaveFocus();
    await userEvent.keyboard("備品の相談");

    await userEvent.tab();
    await pickCategoryByKeyboard(screen);
    await userEvent.tab();
    const tomorrow = await pickTomorrowByKeyboard(screen);

    // チェック
    await userEvent.tab();
    const agree = screen.getByRole("checkbox", { name: "内容を確かめました" });
    await expect(agree, "次はチェック").toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(agree, "スペースキーでチェックが入る").toBeChecked();

    // 送信
    await userEvent.tab();
    await expect(screen.getByRole("button", { name: "送信する" }), "最後は送信").toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSubmit, "onSubmit が 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onSubmit, "onSubmit に入れた値が渡る").toHaveBeenCalledWith({
      title: "備品の相談",
      category: "request",
      dueDate: tomorrow.join("-"),
      agree: true,
    });
  },
};

export const SelectOpen: Story = {
  name: "種別を開いている",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await openSelect(screen);
    for (const name of ["相談", "依頼", "報告"]) {
      await expect(screen.getByRole("option", { name }), `「${name}」が選べる`).toBeVisible();
    }
  },
};

export const SelectOpenDark: Story = {
  ...SelectOpen,
  name: "種別を開いている（暗い表示）",
  globals: { theme: "dark" },
};

export const CalendarOpen: Story = {
  name: "カレンダーを開いている",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await openCalendar(screen);
  },
};

export const CalendarOpenDark: Story = {
  ...CalendarOpen,
  name: "カレンダーを開いている（暗い表示）",
  globals: { theme: "dark" },
};
