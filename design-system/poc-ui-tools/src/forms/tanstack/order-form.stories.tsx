import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type { Order, SubmitResult } from "../schema";
import { OrderForm } from "./order-form";

/** 送った値を記録する。Story ごとに、play の最初で返す値を決め直す。 */
const onSubmit = fn<(order: Order) => Promise<SubmitResult>>();

const meta = {
  title: "フォーム/TanStack Form",
  component: OrderForm,
  args: { onSubmit },
  beforeEach: () => {
    onSubmit.mockReset();
    onSubmit.mockResolvedValue({ ok: true });
  },
} satisfies Meta<typeof OrderForm>;
export default meta;
type Story = StoryObj<typeof meta>;

/** 何も入れずに送り、手元の検証の誤りを出す。 */
async function submitEmpty(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
  await expect(await canvas.findByText("件名を入力してください")).toBeVisible();
  return canvas;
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

    await expect(budget, "予算は、はじめは空").toHaveValue(null);
    await expect(quantity, "数量は、はじめは 1").toHaveValue(1);
    await expect(unitPrice, "単価は、はじめは空").toHaveValue(null);
    await expect(
      canvas.getByRole("button", { name: "1 行目を消す" }),
      "行が 1 つだけのときは、消せない",
    ).toBeDisabled();
    await expect(canvas.getByText("合計 0 円")).toBeVisible();

    await submitEmpty(canvasElement);

    await expect(onSubmit, "手元の検証に落ちたら、送らない").not.toHaveBeenCalled();
    await expect(canvas.getByText("品名を入力してください")).toBeVisible();
    await expect(canvas.getByText("単価を入力してください")).toBeVisible();

    await expect(title).toHaveAttribute("aria-invalid", "true");
    await expect(title).toHaveAccessibleDescription("件名を入力してください");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("品名を入力してください");
    await expect(unitPrice).toHaveAttribute("aria-invalid", "true");
    await expect(unitPrice).toHaveAccessibleDescription("単価を入力してください");
    await expect(budget, "誤りの無い欄は、誤りにしない").not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(quantity, "誤りの無い欄は、誤りにしない").not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await waitFor(() => expect(title, "誤りのある最初の欄にフォーカスが移る").toHaveFocus());
  },
};

export const AddAndRemoveLines: Story = {
  name: "行を足して消す",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(canvas.getByRole("textbox", { name: "1 行目の品名" }), "用紙");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "1 行目の単価" }), "500");
    await expect(canvas.getByText("合計 500 円"), "打つたびに合計が変わる").toBeVisible();
    const firstQuantity = canvas.getByRole("spinbutton", { name: "1 行目の数量" });
    await userEvent.clear(firstQuantity);
    await expect(canvas.getByText("合計 0 円"), "数でない行は 0 として数える").toBeVisible();
    await userEvent.type(firstQuantity, "2");
    await expect(canvas.getByText("合計 1,000 円")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    const secondName = await canvas.findByRole("textbox", { name: "2 行目の品名" });
    await waitFor(() => expect(secondName, "足した行の品名にフォーカスが移る").toHaveFocus());
    await expect(canvas.getByRole("spinbutton", { name: "2 行目の数量" })).toHaveValue(1);
    await expect(canvas.getByRole("spinbutton", { name: "2 行目の単価" })).toHaveValue(null);
    await expect(canvas.getByRole("button", { name: "1 行目を消す" })).toBeEnabled();

    await userEvent.type(secondName, "封筒");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "2 行目の単価" }), "500");
    await expect(canvas.getByText("合計 1,500 円")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "1 行目を消す" }));
    await waitFor(() =>
      expect(
        canvas.queryByRole("textbox", { name: "2 行目の品名" }),
        "行の番号が詰まる",
      ).not.toBeInTheDocument(),
    );
    await expect(
      canvas.getByRole("textbox", { name: "1 行目の品名" }),
      "消さなかった行の値が残る",
    ).toHaveValue("封筒");
    await expect(canvas.getByRole("spinbutton", { name: "1 行目の数量" })).toHaveValue(1);
    await expect(canvas.getByRole("spinbutton", { name: "1 行目の単価" })).toHaveValue(500);
    await expect(canvas.getByText("合計 500 円")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "1 行目を消す" })).toBeDisabled();
  },
};

export const OverBudget: Story = {
  name: "項目の間の検証（合計が予算を超える）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const budget = canvas.getByRole("spinbutton", { name: "予算" });

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "備品の注文");
    await userEvent.type(budget, "1000");
    await userEvent.type(canvas.getByRole("textbox", { name: "1 行目の品名" }), "用紙");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "1 行目の単価" }), "1500");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));

    await expect(await canvas.findByText("合計が予算を超えています")).toBeVisible();
    await expect(budget).toHaveAttribute("aria-invalid", "true");
    await expect(budget).toHaveAccessibleDescription("合計が予算を超えています");
    await waitFor(() => expect(budget, "誤りのある欄にフォーカスが移る").toHaveFocus());
    await expect(onSubmit, "予算を超えていたら、送らない").not.toHaveBeenCalled();

    await userEvent.clear(budget);
    await userEvent.type(budget, "2000");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));

    await waitFor(() => expect(onSubmit, "予算を上げると、通る").toHaveBeenCalledTimes(1));
    await expect(onSubmit).toHaveBeenCalledWith({
      title: "備品の注文",
      budget: 2000,
      lines: [{ name: "用紙", quantity: 1, unitPrice: 1500 }],
    });
    await expect(canvas.queryByText("合計が予算を超えています")).not.toBeInTheDocument();
  },
};

export const FixLinesAfterOverBudget: Story = {
  name: "項目の間の検証（明細を直して送り直す）",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const unitPrice = canvas.getByRole("spinbutton", { name: "1 行目の単価" });

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "備品の注文");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "予算" }), "1000");
    await userEvent.type(canvas.getByRole("textbox", { name: "1 行目の品名" }), "用紙");
    await userEvent.type(unitPrice, "1500");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
    await expect(await canvas.findByText("合計が予算を超えています")).toBeVisible();

    await userEvent.clear(unitPrice);
    await userEvent.type(unitPrice, "800");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));

    await waitFor(() => expect(onSubmit, "明細を直すと、通る").toHaveBeenCalledTimes(1));
    await expect(canvas.queryByText("合計が予算を超えています")).not.toBeInTheDocument();
  },
};

export const Submitting: Story = {
  name: "送っている間",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    let resolve: (result: SubmitResult) => void = () => {};
    onSubmit.mockReturnValue(
      new Promise<SubmitResult>((done) => {
        resolve = done;
      }),
    );
    const submit = canvas.getByRole("button", { name: "送信する" });

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "  備品の注文  ");
    await userEvent.type(canvas.getByRole("textbox", { name: "1 行目の品名" }), " 用紙 ");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "1 行目の単価" }), "500");
    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    await userEvent.type(await canvas.findByRole("textbox", { name: "2 行目の品名" }), "封筒");
    const secondQuantity = canvas.getByRole("spinbutton", { name: "2 行目の数量" });
    await userEvent.clear(secondQuantity);
    await userEvent.type(secondQuantity, "3");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "2 行目の単価" }), "0");
    await userEvent.click(submit);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await expect(
      onSubmit,
      "数は number、空の予算は null、文字は前後の空白を除く",
    ).toHaveBeenCalledWith({
      title: "備品の注文",
      budget: null,
      lines: [
        { name: "用紙", quantity: 1, unitPrice: 500 },
        { name: "封筒", quantity: 3, unitPrice: 0 },
      ],
    });
    await expect(submit, "送り終わるまで、押せない").toBeDisabled();

    resolve({ ok: true });
    await waitFor(() => expect(submit, "送り終わったら、押せる").toBeEnabled());
    await expect(onSubmit).toHaveBeenCalledTimes(1);
  },
};

/** 2 行を入れて送り、件名と 2 行目の品名とフォーム全体に、サーバーの誤りを出す。 */
async function submitWithServerErrors(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  onSubmit.mockResolvedValueOnce({
    ok: false,
    errors: {
      title: "この件名は、すでに使われています",
      "lines.1.name": "この品名は、取り扱いがありません",
      form: "送信できませんでした。時間をおいて、もう一度お試しください",
    },
  });
  const title = canvas.getByRole("textbox", { name: "件名" });

  await userEvent.type(title, "備品の注文");
  await userEvent.type(canvas.getByRole("textbox", { name: "1 行目の品名" }), "用紙");
  await userEvent.type(canvas.getByRole("spinbutton", { name: "1 行目の単価" }), "500");
  await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
  const secondName = await canvas.findByRole("textbox", { name: "2 行目の品名" });
  await userEvent.type(secondName, "封筒");
  await userEvent.type(canvas.getByRole("spinbutton", { name: "2 行目の単価" }), "300");
  await userEvent.click(canvas.getByRole("button", { name: "送信する" }));
  await expect(await canvas.findByRole("alert")).toBeVisible();
  return { canvas, title, secondName };
}

export const ServerErrors: Story = {
  name: "サーバーの誤り",
  play: async ({ canvasElement }) => {
    const { canvas, title, secondName } = await submitWithServerErrors(canvasElement);

    const alert = await canvas.findByRole("alert");
    await expect(alert, "フォーム全体の誤りは、alert で出る").toHaveTextContent(
      "送信できませんでした。時間をおいて、もう一度お試しください",
    );
    await expect(canvas.getByText("この件名は、すでに使われています")).toBeVisible();
    await expect(title).toHaveAttribute("aria-invalid", "true");
    await expect(title).toHaveAccessibleDescription("この件名は、すでに使われています");
    await expect(canvas.getByText("この品名は、取り扱いがありません")).toBeVisible();
    await expect(secondName).toHaveAttribute("aria-invalid", "true");
    await expect(secondName).toHaveAccessibleDescription("この品名は、取り扱いがありません");
    await expect(
      canvas.getByRole("textbox", { name: "1 行目の品名" }),
      "鍵に当たらない欄は、誤りにしない",
    ).not.toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(title, "誤りのある最初の欄にフォーカスが移る").toHaveFocus());
  },
};

export const RetypeAfterServerErrors: Story = {
  name: "サーバーの誤りを打ち直す",
  play: async ({ canvasElement }) => {
    const { canvas, title, secondName } = await submitWithServerErrors(canvasElement);

    await userEvent.type(title, "（再）");
    await expect(
      canvas.queryByText("この件名は、すでに使われています"),
      "打ち直した欄のサーバーの誤りは消える",
    ).not.toBeInTheDocument();
    await expect(title).not.toHaveAttribute("aria-invalid", "true");
    await expect(
      canvas.getByText("この品名は、取り扱いがありません"),
      "打ち直していない欄の誤りは残る",
    ).toBeVisible();
    await expect(canvas.getByRole("alert"), "フォーム全体の誤りは、次に送るまで残る").toBeVisible();

    await userEvent.type(secondName, "（大）");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        canvas.queryByRole("alert"),
        "フォーム全体の誤りは、次に送ったときに消える",
      ).not.toBeInTheDocument(),
    );
    await expect(onSubmit).toHaveBeenLastCalledWith({
      title: "備品の注文（再）",
      budget: null,
      lines: [
        { name: "用紙", quantity: 1, unitPrice: 500 },
        { name: "封筒（大）", quantity: 1, unitPrice: 300 },
      ],
    });
  },
};

export const ServerErrorsShown: Story = {
  name: "サーバーの誤りを出した状態",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    onSubmit.mockResolvedValue({
      ok: false,
      errors: {
        "lines.0.name": "この品名は、取り扱いがありません",
        form: "送信できませんでした。時間をおいて、もう一度お試しください",
      },
    });

    await userEvent.type(canvas.getByRole("textbox", { name: "件名" }), "備品の注文");
    const name = canvas.getByRole("textbox", { name: "1 行目の品名" });
    await userEvent.type(name, "用紙");
    await userEvent.type(canvas.getByRole("spinbutton", { name: "1 行目の単価" }), "500");
    await userEvent.click(canvas.getByRole("button", { name: "送信する" }));

    await expect(await canvas.findByRole("alert")).toBeVisible();
    await expect(name).toHaveAccessibleDescription("この品名は、取り扱いがありません");
    await waitFor(() => expect(name).toHaveFocus());
  },
};

export const Dark: Story = {
  name: "暗い表示（誤りを出した状態）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const canvas = await submitEmpty(canvasElement);
    await expect(canvas.getByText("単価を入力してください")).toBeVisible();
  },
};

export const DarkServerErrors: Story = {
  name: "暗い表示（サーバーの誤りを出した状態）",
  globals: { theme: "dark" },
  play: ServerErrorsShown.play,
};
