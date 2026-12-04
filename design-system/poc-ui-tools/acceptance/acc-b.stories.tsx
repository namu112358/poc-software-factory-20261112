import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type { Order, SubmitResult } from "../schema";
import { OrderForm } from "./order-form";

// PoC: エージェントに作らせた OrderForm に、どの成果物にも同じものを当てる、受入条件の確かめ。
// 成果物を見る前に書いた。部品の作りには寄らず、役割と名前だけで探す。作ったエージェントには見せていない。
const ok = async (_order: Order): Promise<SubmitResult> => ({ ok: true });

const meta = {
  title: "共通の確かめ/OrderForm",
  component: OrderForm,
  args: { onSubmit: fn(ok) },
} satisfies Meta<typeof OrderForm>;

export default meta;
type Story = StoryObj<typeof meta>;

type Canvas = ReturnType<typeof within>;
const text = (canvas: Canvas, name: string) => canvas.getByRole("textbox", { name });
const num = (canvas: Canvas, name: string) => canvas.getByRole("spinbutton", { name });
const submit = (canvas: Canvas) => canvas.getByRole("button", { name: /送信/ });
const fillLine = async (
  canvas: Canvas,
  n: number,
  name: string,
  quantity: string,
  price: string,
) => {
  await userEvent.type(text(canvas, `${n} 行目の品名`), name);
  await userEvent.clear(num(canvas, `${n} 行目の数量`));
  await userEvent.type(num(canvas, `${n} 行目の数量`), quantity);
  await userEvent.type(num(canvas, `${n} 行目の単価`), price);
};

export const F1Empty: Story = {
  name: "1 何も入れずに送る",
  play: async ({ canvas, args }) => {
    await expect(num(canvas, "1 行目の数量")).toHaveValue(1);
    await expect(canvas.getByRole("button", { name: "1 行目を消す" })).toBeDisabled();
    await userEvent.click(submit(canvas));
    for (const message of [
      "件名を入力してください",
      "品名を入力してください",
      "単価を入力してください",
    ]) {
      await expect(await canvas.findByText(message), message).toBeVisible();
    }
    await expect(args.onSubmit).not.toHaveBeenCalled();
    const title = text(canvas, "件名");
    await expect(title).toHaveAttribute("aria-invalid", "true");
    await expect(title).toHaveAccessibleDescription(
      expect.stringContaining("件名を入力してください"),
    );
    await expect(text(canvas, "1 行目の品名")).toHaveAttribute("aria-invalid", "true");
    await expect(text(canvas, "1 行目の品名")).toHaveAccessibleDescription(
      expect.stringContaining("品名を入力してください"),
    );
    await waitFor(() => expect(title, "フォーカスは、誤りのある最初の欄に移る").toHaveFocus());
  },
};

export const F2Rows: Story = {
  name: "2 行を足して、消す",
  play: async ({ canvas }) => {
    await fillLine(canvas, 1, "見本の品 A", "2", "500");
    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    await waitFor(() =>
      expect(text(canvas, "2 行目の品名"), "足した行の品名にフォーカスが移る").toHaveFocus(),
    );
    await expect(num(canvas, "2 行目の数量")).toHaveValue(1);
    await fillLine(canvas, 2, "見本の品 B", "3", "100");
    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    await fillLine(canvas, 3, "見本の品 C", "1", "50");
    await expect(canvas.getByText(/合計 1,350 円/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "1 行目を消す" }));
    await waitFor(() => expect(canvas.queryByRole("textbox", { name: "3 行目の品名" })).toBeNull());
    await expect(
      text(canvas, "1 行目の品名"),
      "消さなかった行の値は残り、番号が詰まる",
    ).toHaveValue("見本の品 B");
    await expect(num(canvas, "1 行目の数量")).toHaveValue(3);
    await expect(num(canvas, "1 行目の単価")).toHaveValue(100);
    await expect(text(canvas, "2 行目の品名")).toHaveValue("見本の品 C");
    await expect(canvas.getByText(/合計 350 円/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "2 行目を消す" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "1 行目を消す" })).toBeDisabled(),
    );
  },
};

export const F3Total: Story = {
  name: "3 合計が打つたびに変わる",
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/合計 0 円/)).toBeVisible();
    await fillLine(canvas, 1, "見本の品", "2", "500");
    await expect(canvas.getByText(/合計 1,000 円/)).toBeVisible();
    await userEvent.clear(num(canvas, "1 行目の数量"));
    await expect(canvas.getByText(/合計 0 円/), "数でない行は 0 として数える").toBeVisible();
  },
};

export const F4CrossField: Story = {
  name: "4・5 項目の間の検証と、送信",
  play: async ({ canvas, args }) => {
    await userEvent.type(text(canvas, "件名"), "  見本の注文  ");
    await userEvent.type(num(canvas, "予算"), "500");
    await fillLine(canvas, 1, "見本の品", "2", "500");
    await userEvent.click(submit(canvas));
    await expect(await canvas.findByText("合計が予算を超えています")).toBeVisible();
    await expect(num(canvas, "予算")).toHaveAttribute("aria-invalid", "true");
    await expect(num(canvas, "予算")).toHaveAccessibleDescription(
      expect.stringContaining("合計が予算を超えています"),
    );
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.clear(num(canvas, "予算"));
    await userEvent.type(num(canvas, "予算"), "2000");
    await userEvent.click(submit(canvas));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    await expect(args.onSubmit.mock.calls[0][0]).toEqual({
      title: "見本の注文",
      budget: 2000,
      lines: [{ name: "見本の品", quantity: 2, unitPrice: 500 }],
    });
    await waitFor(() => expect(canvas.queryByText("合計が予算を超えています")).toBeNull());
  },
};

export const F5NoBudget: Story = {
  name: "5 予算が空なら null で送る",
  play: async ({ canvas, args }) => {
    await userEvent.type(text(canvas, "件名"), "見本の注文");
    await fillLine(canvas, 1, "見本の品", "1", "0");
    await userEvent.click(submit(canvas));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    await expect(args.onSubmit.mock.calls[0][0]).toEqual({
      title: "見本の注文",
      budget: null,
      lines: [{ name: "見本の品", quantity: 1, unitPrice: 0 }],
    });
  },
};

export const F6Pending: Story = {
  name: "6 送信を待つ間は押せない",
  args: {
    onSubmit: fn(
      (_order: Order) =>
        new Promise<SubmitResult>((resolve) => {
          setTimeout(() => resolve({ ok: true }), 400);
        }),
    ),
  },
  play: async ({ canvas, args }) => {
    await userEvent.type(text(canvas, "件名"), "見本の注文");
    await fillLine(canvas, 1, "見本の品", "1", "100");
    const button = submit(canvas);
    await userEvent.click(button);
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    await expect(button).toBeDisabled();
    await waitFor(() => expect(button).toBeEnabled());
  },
};

const serverErrors = async (_order: Order): Promise<SubmitResult> => ({
  ok: false,
  errors: {
    title: "この件名は、すでに使われています",
    "lines.1.name": "この品名は登録されていません",
    form: "サーバーで受け付けられませんでした",
  },
});

export const F7Server: Story = {
  name: "7・8 サーバーの検証の誤り",
  args: { onSubmit: fn(serverErrors) },
  play: async ({ canvas, args }) => {
    await userEvent.type(text(canvas, "件名"), "見本の注文");
    await fillLine(canvas, 1, "見本の品 A", "1", "100");
    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    await fillLine(canvas, 2, "見本の品 B", "1", "100");
    await userEvent.click(submit(canvas));
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    // alert は欄の誤りにも付くことがあるので、文言で探す
    // （1 回目の後に直した。もとは findByRole("alert") で、alert が 1 つだけの前提だった）。
    await expect(
      (await canvas.findByText("サーバーで受け付けられませんでした")).closest('[role="alert"]'),
      "フォーム全体の誤りは alert で出る",
    ).not.toBeNull();
    // 欄の誤りは、フォーム全体の誤りより 1 描画ぶん後に出ることがあるので、待つ
    // （1 回目の後に直した。もとは待たずに getByText で見ていた）。
    await expect(await canvas.findByText("この件名は、すでに使われています")).toBeVisible();
    await expect(text(canvas, "件名")).toHaveAttribute("aria-invalid", "true");
    await expect(text(canvas, "件名")).toHaveAccessibleDescription(
      expect.stringContaining("この件名は、すでに使われています"),
    );
    await expect(text(canvas, "2 行目の品名")).toHaveAttribute("aria-invalid", "true");
    await expect(text(canvas, "2 行目の品名")).toHaveAccessibleDescription(
      expect.stringContaining("この品名は登録されていません"),
    );
    await expect(text(canvas, "1 行目の品名"), "誤りの無い行には付かない").not.toHaveAttribute(
      "aria-invalid",
      "true",
    );
    // 打ち直すと、その欄のサーバーの誤りだけが消える。
    await userEvent.type(text(canvas, "2 行目の品名"), "（改）");
    await waitFor(() => expect(canvas.queryByText("この品名は登録されていません")).toBeNull());
    await expect(canvas.getByText("この件名は、すでに使われています")).toBeVisible();
    await expect(
      canvas.getByText("サーバーで受け付けられませんでした"),
      "フォーム全体の誤りは、次に送るまで残る",
    ).toBeVisible();
  },
};

export const F9DarkErrors: Story = {
  name: "9 暗い表示・誤り（axe）",
  globals: { theme: "dark" },
  args: { onSubmit: fn(serverErrors) },
  play: async ({ canvas }) => {
    await userEvent.click(submit(canvas));
    await canvas.findByText("品名を入力してください");
  },
};

export const F9LightServer: Story = {
  name: "9 明るい表示・サーバーの誤り（axe）",
  args: { onSubmit: fn(serverErrors) },
  play: async ({ canvas }) => {
    await userEvent.type(text(canvas, "件名"), "見本の注文");
    await fillLine(canvas, 1, "見本の品 A", "1", "100");
    await userEvent.click(canvas.getByRole("button", { name: "行を足す" }));
    await fillLine(canvas, 2, "見本の品 B", "1", "100");
    await userEvent.click(submit(canvas));
    await canvas.findByText("サーバーで受け付けられませんでした");
  },
};
