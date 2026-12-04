import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { EntryForm } from "./entry-form";

// PoC: エージェントに作らせた EntryForm に、どの成果物にも同じものを当てる、受入条件の確かめ。
// 成果物を見る前に書いた。部品の作りには寄らず、役割と名前だけで探す。作ったエージェントには見せていない。
const meta = {
  title: "共通の確かめ/EntryForm",
  component: EntryForm,
  args: { onSubmit: fn() },
} satisfies Meta<typeof EntryForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = (el: HTMLElement) => within(el.ownerDocument.body);
type Page = ReturnType<typeof page>;

/** 「種別」を開くボタン（role は combobox でも button でもよい）。 */
const categoryTrigger = (body: Page): HTMLElement =>
  body.queryByRole("combobox", { name: /種別/ }) ?? body.getByRole("button", { name: /種別/ });
const dueButton = (body: Page) => body.getByRole("button", { name: /期日/ });
const submit = (body: Page) => body.getByRole("button", { name: "送信する" });

/** いま指している選択肢（フォーカス・aria-activedescendant・data-highlighted のどれでもよい）。 */
const activeOption = (doc: Document): HTMLElement | null => {
  const active = doc.activeElement as HTMLElement | null;
  if (active?.getAttribute("role") === "option") return active;
  const ref = active?.getAttribute("aria-activedescendant");
  if (ref) return doc.getElementById(ref);
  return doc.querySelector<HTMLElement>('[role="option"][data-highlighted]');
};

const fillByMouse = async (body: Page) => {
  await userEvent.type(body.getByRole("textbox", { name: "件名" }), "見本の件名");
  await userEvent.click(categoryTrigger(body));
  await userEvent.click(await body.findByRole("option", { name: "依頼" }));
  await waitFor(() => expect(body.queryByRole("option")).toBeNull());
  await userEvent.click(dueButton(body));
  const grid = await body.findByRole("grid");
  // 日の書き方は、土台と言葉の設定で「15」とも「15日」ともなる（1 回目の後に直した。もとは "15" だけ）。
  await userEvent.click(within(grid).getByText(/^15日?$/));
  await waitFor(() => expect(body.queryByRole("grid")).toBeNull());
  await userEvent.click(body.getByRole("checkbox", { name: "内容を確かめました" }));
};

export const E1Names: Story = {
  name: "1 欄の名前",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await expect(body.getByRole("textbox", { name: "件名" })).toBeVisible();
    await expect(categoryTrigger(body)).toBeVisible();
    await expect(categoryTrigger(body)).toHaveTextContent("選んでください");
    await expect(dueButton(body)).toHaveTextContent("日付を選ぶ");
    await expect(body.getByRole("checkbox", { name: "内容を確かめました" })).toBeVisible();
    await expect(submit(body)).toHaveAttribute("type", "submit");
  },
};

export const E2Errors: Story = {
  name: "2〜4 何も入れずに送る",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    await userEvent.click(submit(body));
    for (const text of [
      "件名を入力してください",
      "種別を選んでください",
      "期日を選んでください",
      "内容を確かめてから送信してください",
    ]) {
      await expect(await body.findByText(text), text).toBeVisible();
    }
    await expect(args.onSubmit).not.toHaveBeenCalled();
    const title = body.getByRole("textbox", { name: "件名" });
    await expect(title, "誤りのある欄は aria-invalid").toHaveAttribute("aria-invalid", "true");
    await expect(title, "誤りの文言が、欄の読み上げの説明に入る").toHaveAccessibleDescription(
      expect.stringContaining("件名を入力してください"),
    );
    await waitFor(() => expect(title, "フォーカスは、誤りのある最初の欄に移る").toHaveFocus());
  },
};

export const E5TooLong: Story = {
  name: "5 件名が長い",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const title = body.getByRole("textbox", { name: "件名" });
    // maxlength で止める形でも、送って誤りを出す形でも、21 文字の件名が送られないことを確かめる。
    await userEvent.type(title, "あいうえおかきくけこさしすせそたちつてとな");
    if ((title as HTMLInputElement).value.length > 20) {
      await userEvent.click(submit(body));
      await expect(await body.findByText("件名は 20 文字までで入力してください")).toBeVisible();
    }
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const E6ClearOnFix: Story = {
  name: "6 直すと誤りが消える",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.click(submit(body));
    await body.findByText("件名を入力してください");
    await userEvent.type(body.getByRole("textbox", { name: "件名" }), "見本");
    await waitFor(() => expect(body.queryByText("件名を入力してください")).toBeNull());
    await userEvent.click(body.getByRole("checkbox", { name: "内容を確かめました" }));
    await waitFor(() => expect(body.queryByText("内容を確かめてから送信してください")).toBeNull());
    await expect(
      body.getByText("種別を選んでください"),
      "直していない欄の誤りは残る",
    ).toBeVisible();
  },
};

export const E7Submit: Story = {
  name: "7 正しく入れて送る（マウス）",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    await fillByMouse(body);
    await expect(dueButton(body)).toHaveTextContent(/\d{4}\/\d{1,2}\/15/);
    await userEvent.click(submit(body));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    const values = args.onSubmit.mock.calls[0][0];
    await expect(values.title).toBe("見本の件名");
    await expect(values.category).toBe("request");
    await expect(values.dueDate).toMatch(/^\d{4}-\d{2}-15$/);
    await expect(values.agree).toBe(true);
  },
};

export const E8Keyboard: Story = {
  name: "8 キーボードだけで最後まで",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const doc = canvasElement.ownerDocument;
    await userEvent.tab();
    await expect(body.getByRole("textbox", { name: "件名" }), "Tab で件名へ").toHaveFocus();
    await userEvent.keyboard("見本の件名");
    await userEvent.tab();
    await expect(categoryTrigger(body), "Tab で種別へ").toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await body.findByRole("option", { name: "依頼" });
    // 「依頼」を指すまで ↓ を押す（開いたときに何を指すかは、土台によって違ってよい）。
    for (let i = 0; i < 4 && activeOption(doc)?.textContent?.trim() !== "依頼"; i++) {
      await userEvent.keyboard("{ArrowDown}");
    }
    await expect(activeOption(doc), "↓ で「依頼」を指せる").toHaveTextContent("依頼");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(body.queryByRole("option")).toBeNull());
    await waitFor(() => expect(categoryTrigger(body), "選ぶと、種別のボタンに戻る").toHaveFocus());
    await userEvent.tab();
    await expect(dueButton(body), "Tab で期日へ").toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const grid = await body.findByRole("grid");
    await waitFor(() =>
      expect(grid.contains(doc.activeElement), "開くと、フォーカスがカレンダーの中に入る").toBe(
        true,
      ),
    );
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(body.queryByRole("grid"), "選ぶと、カレンダーが閉じる").toBeNull());
    await waitFor(() => expect(dueButton(body), "選ぶと、期日のボタンに戻る").toHaveFocus());
    await expect(dueButton(body)).toHaveTextContent(/\d{4}\/\d{1,2}\/\d{1,2}/);
    await userEvent.tab();
    await expect(body.getByRole("checkbox", { name: "内容を確かめました" })).toHaveFocus();
    await userEvent.keyboard(" ");
    await userEvent.tab();
    await expect(submit(body), "Tab で送信へ").toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    const values = args.onSubmit.mock.calls[0][0];
    await expect(values.category).toBe("request");
    await expect(values.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  },
};

export const E9DarkErrors: Story = {
  name: "9 暗い表示・誤り（axe）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.click(submit(body));
    await body.findByText("種別を選んでください");
  },
};

export const E9SelectOpen: Story = {
  name: "9 選択を開いた状態（axe）",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.click(categoryTrigger(body));
    await body.findByRole("option", { name: "報告" });
  },
};

export const E9CalendarOpen: Story = {
  name: "9 暗い表示・カレンダーを開いた状態（axe）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await userEvent.click(dueButton(body));
    await body.findByRole("grid");
  },
};
