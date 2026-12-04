import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type { Order, SubmitResult } from "../schema";
import { OrderForm } from "./order-form";

const onSubmit = fn<(order: Order) => Promise<SubmitResult>>();

const meta = {
  title: "フォーム/React Hook Form",
  component: OrderForm,
  args: { onSubmit },
  beforeEach: () => {
    onSubmit.mockResolvedValue({ ok: true });
  },
} satisfies Meta<typeof OrderForm>;
export default meta;
type Story = StoryObj<typeof meta>;

type Canvas = ReturnType<typeof within>;

/** 何も入れずに送り、手元の検証の誤りを出す。 */
async function submitEmpty(canvas: Canvas) {
  await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
  await expect(await canvas.findByText("件名を入力してください")).toBeVisible();
}

/** n 行目に、品名・数量・単価を入れる。 */
async function fillLine(canvas: Canvas, n: number, name: string, quantity: string, price: string) {
  await userEvent.type(canvas.getByRole("textbox", { name: `${n} 行目の品名` }), name);
  const quantityInput = canvas.getByRole("spinbutton", { name: `${n} 行目の数量` });
  await userEvent.clear(quantityInput);
  await userEvent.type(quantityInput, quantity);
  await userEvent.type(canvas.getByRole("spinbutton", { name: `${n} 行目の単価` }), price);
}

export const Initial: Story = {
  name: "はじめ（何も入れずに送る）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByRole("textbox", { name: "件名" });
    const budget = canvas.getByRole("spinbutton", { name: "予算" });
    const name = canvas.getByRole("textbox", { name: "1 行目の品名" });
    const quantity = canvas.getByRole("spinbutton", { name: "1 行目の数量" });
    const unitPrice = canvas.getByRole("spinbutton", { name: "1 行目の単価" });

    await expect(budget, "予算は数の欄").toHaveAttribute("type", "number");
    await expect(quantity, "数量のはじめの値は 1").toHaveValue(1);
    await expect(unitPrice, "単価ははじめは空").toHaveValue(null);
    await expect(
      canvas.getByRole("button", { name: "1 行目を消す" }),
      "行が 1 つだけのときは消せない",
    ).toBeDisabled();
    await expect(canvas.getByText("合計 0 円")).toBeVisible();

    await submitEmpty(canvas);

    await expect(onSubmit, "誤りがあるときは送らない").not.toHaveBeenCalled();
    await expect(title, "件名の誤り").toHaveAttribute("aria-invalid", "true");
    await expect(title).toHaveAccessibleDescription("件名を入力してください");
    await expect(name, "品名の誤り").toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("品名を入力してください");
    await expect(unitPrice, "単価の誤り").toHaveAttribute("aria-invalid", "true");
    await expect(unitPrice).toHaveAccessibleDescription("単価を入力してください");
    await expect(budget, "空の予算は誤りではない").not.toHaveAttribute("aria-invalid");
    await expect(quantity, "数量 1 は誤りではない").not.toHaveAttribute("aria-invalid");
    await expect(title, "誤りのある最初の欄にフォーカスが移る").toHaveFocus();
  },
};

export const AddAndRemoveLines: Story = {
  name: "行を足して消す",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fillLine(canvas, 1, "鉛筆", "10", "100");
    await expect(canvas.getByText("合計 1,000 円"), "打つたびに合計が変わる").toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    const secondName = await canvas.findByRole("textbox", { name: "2 行目の品名" });
    await expect(secondName, "足した行の品名にフォーカスが移る").toHaveFocus();
    await expect(canvas.getByRole("spinbutton", { name: "2 行目の数量" })).toHaveValue(1);
    await expect(canvas.getByRole("spinbutton", { name: "2 行目の単価" })).toHaveValue(null);
    await expect(canvas.getByText("合計 1,000 円"), "空の行は 0 として数える").toBeVisible();

    await fillLine(canvas, 2, "消しゴム", "2", "250");
    await expect(canvas.getByText("合計 1,500 円")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "1 行目を消す" }));
    await waitFor(() =>
      expect(canvas.queryByRole("textbox", { name: "2 行目の品名" }), "番号が詰まる").toBeNull(),
    );
    const firstName = canvas.getByRole("textbox", { name: "1 行目の品名" });
    await expect(firstName, "もとの 2 行目の値が残る").toHaveValue("消しゴム");
    await expect(canvas.getByRole("spinbutton", { name: "1 行目の数量" })).toHaveValue(2);
    await expect(canvas.getByRole("spinbutton", { name: "1 行目の単価" })).toHaveValue(250);
    await expect(canvas.getByText("合計 500 円")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "1 行目を消す" })).toBeDisabled();
    await waitFor(() => expect(firstName, "消した場所に来た行にフォーカスが移る").toHaveFocus());

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "文具の注文");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await expect(onSubmit, "消した行は送られない").toHaveBeenCalledWith({
      title: "文具の注文",
      budget: null,
      lines: [{ name: "消しゴム", quantity: 2, unitPrice: 250 }],
    });
  },
};

export const BudgetExceeded: Story = {
  name: "項目の間の検証（合計が予算を超える）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const budget = canvas.getByRole("spinbutton", { name: "予算" });
    const submit = canvas.getByRole("button", { name: "送信する" });
    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "文具の注文");
    await userEvent.type(budget, "1000");
    await fillLine(canvas, 1, "鉛筆", "15", "100");
    await expect(canvas.getByText("合計 1,500 円")).toBeVisible();

    await userEvent.click(submit);
    await expect(await canvas.findByText("合計が予算を超えています")).toBeVisible();
    await expect(budget).toHaveAttribute("aria-invalid", "true");
    await expect(budget).toHaveAccessibleDescription("合計が予算を超えています");
    await expect(budget, "誤りのある欄にフォーカスが移る").toHaveFocus();
    await expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.clear(budget);
    await userEvent.type(budget, "2000");
    await userEvent.click(submit);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await expect(onSubmit).toHaveBeenCalledWith({
      title: "文具の注文",
      budget: 2000,
      lines: [{ name: "鉛筆", quantity: 15, unitPrice: 100 }],
    });
    await expect(canvas.queryByText("合計が予算を超えています")).toBeNull();
  },
};

export const Submitting: Story = {
  name: "正しい値を送る（終わるまで押せない）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    let finish: (result: SubmitResult) => void = () => {};
    onSubmit.mockReturnValueOnce(
      new Promise<SubmitResult>((resolve) => {
        finish = resolve;
      }),
    );
    const submit = canvas.getByRole("button", { name: "送信する" });

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "  文具の注文  ");
    await fillLine(canvas, 1, " 鉛筆 ", "3", "120");
    await userEvent.click(submit);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await expect(onSubmit, "数は number、空の予算は null、文字は空白を除く").toHaveBeenCalledWith({
      title: "文具の注文",
      budget: null,
      lines: [{ name: "鉛筆", quantity: 3, unitPrice: 120 }],
    });
    await expect(submit, "終わるまで押せない").toBeDisabled();

    finish({ ok: true });
    await waitFor(() => expect(submit, "終わったら押せる").toBeEnabled());
    await expect(onSubmit).toHaveBeenCalledTimes(1);
  },
};

export const ServerErrors: Story = {
  name: "サーバーの誤り",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    onSubmit.mockResolvedValueOnce({
      ok: false,
      errors: {
        form: "送信できませんでした。時間をおいて、もう一度お試しください",
        title: "同じ件名の注文がすでにあります",
        "lines.0.name": "この品名は取り扱いがありません",
      },
    });
    const title = canvas.getByRole("textbox", { name: "件名" });
    const name = canvas.getByRole("textbox", { name: "1 行目の品名" });
    const submit = canvas.getByRole("button", { name: "送信する" });
    await userEvent.type(title, "文具の注文");
    await fillLine(canvas, 1, "鉛筆", "3", "120");
    await userEvent.click(submit);

    const formError = await canvas.findByText(
      "送信できませんでした。時間をおいて、もう一度お試しください",
    );
    await expect(formError, "フォームの誤りは role=alert で出る").toHaveRole("alert");
    await expect(title).toHaveAttribute("aria-invalid", "true");
    await expect(title).toHaveAccessibleDescription("同じ件名の注文がすでにあります");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("この品名は取り扱いがありません");
    await expect(submit).toBeEnabled();

    await userEvent.type(title, "（追加）");
    await waitFor(() =>
      expect(title, "打ち直した欄の誤りは消える").not.toHaveAttribute("aria-invalid"),
    );
    await expect(canvas.queryByText("同じ件名の注文がすでにあります")).toBeNull();
    await expect(name, "打ち直していない欄の誤りは残る").toHaveAttribute("aria-invalid", "true");
    await expect(formError, "フォームの誤りは、次に送るまで残る").toBeVisible();

    await userEvent.type(name, "（黒）");
    await waitFor(() => expect(name).not.toHaveAttribute("aria-invalid"));

    await userEvent.click(submit);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        canvas.queryByText("送信できませんでした。時間をおいて、もう一度お試しください"),
        "フォームの誤りは、次に送ったときに消える",
      ).toBeNull(),
    );
  },
};

export const ErrorsLight: Story = {
  name: "誤りを出した状態（明るい表示）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    onSubmit.mockResolvedValueOnce({
      ok: false,
      errors: { form: "送信できませんでした", "lines.0.name": "この品名は取り扱いがありません" },
    });
    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "文具の注文");
    await fillLine(canvas, 1, "鉛筆", "3", "120");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
    await expect(await canvas.findByText("送信できませんでした")).toBeVisible();
    // サーバーの誤りを残したまま、別の欄を空にして、手元の誤りも出す。
    await userEvent.clear(canvas.getByRole("spinbutton", { name: "1 行目の単価" }));
    await expect(await canvas.findByText("単価を入力してください")).toBeVisible();
    await expect(canvas.getByText("この品名は取り扱いがありません")).toBeVisible();
    await expect(canvas.getByText("送信できませんでした")).toBeVisible();
  },
};

export const ErrorsDark: Story = {
  name: "誤りを出した状態（暗い表示）",
  globals: { theme: "dark" },
  play: ErrorsLight.play,
};
