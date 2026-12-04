import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { EntryForm } from "./entry-form";

const meta = {
  title: "ui-sdk/入力のフォーム",
  component: EntryForm,
  args: { onSubmit: fn() },
} satisfies Meta<typeof EntryForm>;
export default meta;
type Story = StoryObj<typeof meta>;

type Screen = ReturnType<typeof within>;

const screenOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

const titleOf = (screen: Screen) => screen.getByRole("textbox", { name: "件名" });
const categoryOf = (screen: Screen) => screen.getByRole("combobox", { name: "種別" });
const dueDateOf = (screen: Screen) => screen.getByRole("button", { name: /期日/ });
const agreeOf = (screen: Screen) => screen.getByRole("checkbox", { name: "内容を確かめました" });
const submitOf = (screen: Screen) => screen.getByRole("button", { name: "送信する" });

const pad = (value: number) => String(value).padStart(2, "0");

/** 今日から `offset` 日後の、その土地の日付。`separator` でつなぐ。 */
function localDate(offset: number, separator: string) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join(separator);
}

/** 開く動きが終わるまで待つ（途中のコマは半透明で、axe の色の検査が正しく測れない）。 */
async function settled(element: HTMLElement) {
  await waitFor(() => expect(element).toBeVisible());
  await Promise.all(element.getAnimations().map((animation) => animation.finished));
}

async function submitEmpty(screen: Screen) {
  await userEvent.click(submitOf(screen));
  await screen.findByText("件名を入力してください");
}

async function openCategory(screen: Screen) {
  await userEvent.click(categoryOf(screen));
  const listbox = await screen.findByRole("listbox");
  await settled(listbox);
  return listbox;
}

async function openCalendar(screen: Screen) {
  await userEvent.click(dueDateOf(screen));
  const grid = await screen.findByRole("grid");
  await settled(grid);
  return grid;
}

export const Empty: Story = {
  name: "何も入れていない",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await expect(titleOf(screen), "件名の欄がある").toHaveValue("");
    await expect(categoryOf(screen), "種別は、選ぶまで「選んでください」と出す").toHaveTextContent(
      "選んでください",
    );
    await expect(dueDateOf(screen), "期日は、選ぶまで「日付を選ぶ」と出す").toHaveTextContent(
      "日付を選ぶ",
    );
    await expect(agreeOf(screen), "確かめの印は、最初は入っていない").not.toBeChecked();
    await expect(submitOf(screen), "送信のボタンは type=submit").toHaveAttribute("type", "submit");
    await expect(titleOf(screen), "誤りの無い欄に aria-invalid は付かない").not.toHaveAttribute(
      "aria-invalid",
    );
  },
};

export const Errors: Story = {
  name: "誤りが出ている",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);

    await expect(args.onSubmit, "誤りがあるときは onSubmit を呼ばない").not.toHaveBeenCalled();
    for (const message of [
      "件名を入力してください",
      "種別を選んでください",
      "期日を選んでください",
      "内容を確かめてから送信してください",
    ]) {
      await expect(screen.getByText(message), `「${message}」が見える`).toBeVisible();
    }

    const title = titleOf(screen);
    await expect(title, "件名の欄が aria-invalid になる").toHaveAttribute("aria-invalid", "true");
    await expect(title, "誤りの文言が件名の欄の説明に入る").toHaveAccessibleDescription(
      "件名を入力してください",
    );
    await expect(categoryOf(screen), "種別の欄の説明にも入る").toHaveAccessibleDescription(
      "種別を選んでください",
    );
    await expect(dueDateOf(screen), "期日の欄の説明にも入る").toHaveAccessibleDescription(
      "期日を選んでください",
    );
    await expect(agreeOf(screen), "確かめの印の説明にも入る").toHaveAccessibleDescription(
      "内容を確かめてから送信してください",
    );
    await expect(title, "フォーカスは、誤りのある最初の欄（件名）に移る").toHaveFocus();
  },
};

export const ErrorsDark: Story = {
  name: "誤りが出ている（暗い表示）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);
    await expect(titleOf(screen), "暗い表示でも件名の欄が誤りになる").toHaveAttribute(
      "aria-invalid",
      "true",
    );
  },
};

export const FixErrors: Story = {
  name: "誤りを直すと、その欄の誤りが消える",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    await submitEmpty(screen);

    const title = titleOf(screen);
    await userEvent.type(title, "あ".repeat(21));
    await expect(
      screen.queryByText("件名を入力してください"),
      "打つと「入力してください」は消える",
    ).toBeNull();
    await expect(
      screen.getByText("件名は 20 文字までで入力してください"),
      "21 文字では、長さの誤りが出る",
    ).toBeVisible();
    await userEvent.type(title, "{Backspace}");
    await expect(
      screen.queryByText("件名は 20 文字までで入力してください"),
      "20 文字にすると、次に送るのを待たずに消える",
    ).toBeNull();
    await expect(title, "直した欄の aria-invalid は外れる").not.toHaveAttribute("aria-invalid");
    await expect(
      screen.getByText("種別を選んでください"),
      "直していない欄の誤りは残る",
    ).toBeVisible();

    await userEvent.click(submitOf(screen));
    await expect(categoryOf(screen), "次の誤りのある欄（種別）にフォーカスが移る").toHaveFocus();

    await openCategory(screen);
    await userEvent.click(screen.getByRole("option", { name: "報告" }));
    await waitFor(() =>
      expect(screen.queryByText("種別を選んでください"), "選ぶと種別の誤りは消える").toBeNull(),
    );

    await openCalendar(screen);
    await userEvent.click(
      within(screen.getByRole("grid")).getByRole("gridcell", { current: "date" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("期日を選んでください"), "選ぶと期日の誤りは消える").toBeNull(),
    );

    await userEvent.click(agreeOf(screen));
    await expect(
      screen.queryByText("内容を確かめてから送信してください"),
      "印を入れると確かめの誤りは消える",
    ).toBeNull();
    await expect(args.onSubmit, "まだ送っていない").not.toHaveBeenCalled();
  },
};

export const TitleTooLong: Story = {
  name: "件名が 21 文字以上",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);
    await userEvent.type(titleOf(screen), "あ".repeat(21));
    await userEvent.click(submitOf(screen));
    await expect(
      await screen.findByText("件名は 20 文字までで入力してください"),
      "長さの誤りが出る",
    ).toBeVisible();
    await expect(args.onSubmit, "onSubmit は呼ばない").not.toHaveBeenCalled();
  },
};

export const CategoryOpen: Story = {
  name: "種別を開いた",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const listbox = await openCategory(screen);
    const options = within(listbox).getAllByRole("option");
    await expect(
      options.map((option) => option.textContent),
      "選択肢は、相談・依頼・報告の順",
    ).toEqual(["相談", "依頼", "報告"]);
  },
};

export const CategoryOpenDark: Story = {
  name: "種別を開いた（暗い表示）",
  globals: { theme: "dark" },
  play: CategoryOpen.play,
};

export const CalendarOpen: Story = {
  name: "期日のカレンダーを開いた",
  play: async ({ canvasElement }) => {
    const screen = screenOf(canvasElement);
    const grid = await openCalendar(screen);
    const today = new Date();
    await expect(grid, "開いたときに出る月は、今日の月").toHaveAccessibleName(
      `${today.getFullYear()}年${today.getMonth() + 1}月`,
    );
    await expect(
      grid.querySelector(`[data-value="${localDate(0, "-")}"]`),
      "今日の日が、カレンダーの中にある",
    ).not.toBeNull();
  },
};

export const CalendarOpenDark: Story = {
  name: "期日のカレンダーを開いた（暗い表示）",
  globals: { theme: "dark" },
  play: CalendarOpen.play,
};

async function chooseCategoryByKeyboard(screen: Screen) {
  await userEvent.tab();
  const category = categoryOf(screen);
  await expect(category, "次の Tab で種別に移る").toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await settled(await screen.findByRole("listbox"));
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await waitFor(() => expect(category, "矢印キーと Enter で選べる").toHaveTextContent("依頼"));
  await waitFor(() => expect(category, "選ぶと、フォーカスは種別に戻る").toHaveFocus());
}

async function chooseTomorrowByKeyboard(screen: Screen) {
  await userEvent.tab();
  const dueDate = dueDateOf(screen);
  await expect(dueDate, "次の Tab で期日に移る").toHaveFocus();
  await userEvent.keyboard("{Enter}");
  const grid = await screen.findByRole("grid");
  const focused = () => grid.ownerDocument.activeElement;
  await waitFor(() =>
    expect(grid.contains(focused()), "開くと、フォーカスがカレンダーの日に入る").toBe(true),
  );
  await expect(focused(), "フォーカスは今日の日にある").toHaveAttribute(
    "data-value",
    localDate(0, "-"),
  );
  await userEvent.keyboard("{ArrowRight}");
  await waitFor(() =>
    expect(focused(), "右の矢印キーで次の日に移る").toHaveAttribute(
      "data-value",
      localDate(1, "-"),
    ),
  );
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(screen.queryByRole("grid"), "選ぶとポップアップが閉じる").toBeNull());
  await expect(dueDate, "ボタンに 2026/12/15 の形で出る").toHaveTextContent(localDate(1, "/"));
  await waitFor(() => expect(dueDate, "選ぶと、フォーカスは期日のボタンに戻る").toHaveFocus());
}

export const KeyboardOnly: Story = {
  name: "キーボードだけで最後まで",
  play: async ({ args, canvasElement }) => {
    const screen = screenOf(canvasElement);

    await userEvent.tab();
    await expect(titleOf(screen), "最初の Tab で件名に入る").toHaveFocus();
    await userEvent.keyboard("備品の相談");

    await chooseCategoryByKeyboard(screen);
    await chooseTomorrowByKeyboard(screen);

    await userEvent.tab();
    const agree = agreeOf(screen);
    await expect(agree, "次の Tab で確かめの印に移る").toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(agree, "Space で印が入る").toBeChecked();

    await userEvent.tab();
    await expect(submitOf(screen), "次の Tab で送信のボタンに移る").toHaveFocus();
    await userEvent.keyboard("{Enter}");

    await expect(args.onSubmit, "onSubmit が 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onSubmit, "決められた形の値で呼ばれる").toHaveBeenCalledWith({
      title: "備品の相談",
      category: "request",
      dueDate: localDate(1, "-"),
      agree: true,
    });
    await expect(screen.queryByRole("alert"), "誤りは出ていない").toBeNull();
  },
};
