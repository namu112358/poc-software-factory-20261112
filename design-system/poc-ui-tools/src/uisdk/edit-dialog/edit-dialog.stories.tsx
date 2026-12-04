import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import { EditDialog } from "./edit-dialog";

/**
 * 名前を変えるダイアログ（土台は ui-sdk）。
 * play では、利用者から見た振る舞い（開く・フォーカス・キーボード・読み上げの名前）だけを確かめる。
 * axe は、play が終わった時点の画面に、すべての Story でかかる。
 */
const meta = {
  title: "ui-sdk/ダイアログ",
  component: EditDialog,
  args: {
    name: "見本の一覧",
    onSave: fn(),
  },
} satisfies Meta<typeof EditDialog>;

export default meta;
type Story = StoryObj<typeof meta>;
type PlayContext = Parameters<NonNullable<Story["play"]>>[0];

/** 「名前を変える」を押して開き、見えるまで待って、ダイアログと欄を返す。 */
async function openDialog({ canvas, userEvent }: Pick<PlayContext, "canvas" | "userEvent">) {
  await userEvent.click(canvas.getByRole("button", { name: "名前を変える" }));
  const dialog = await canvas.findByRole("dialog", { name: "名前を変える" });
  // 開く動きの最初のコマは透明なので、見えるまで待つ。
  await waitFor(() => expect(dialog).toBeVisible());
  const input = canvas.getByRole("textbox", { name: "名前" });
  await waitFor(() => expect(input).toHaveFocus());
  return { dialog, input };
}

async function expectClosed({ canvas }: Pick<PlayContext, "canvas">) {
  await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull());
}

/** 閉じている。開くボタンだけが見える。 */
export const Closed: Story = {
  name: "閉じている",
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "名前を変える" })).toBeVisible();
    await expect(canvas.queryByRole("dialog")).toBeNull();
  },
};

/** 開いている。フォーカスは「名前」の欄に入り、欄にはいまの名前が入っている。 */
export const Open: Story = {
  name: "開いている",
  play: async ({ canvas, userEvent }) => {
    const { dialog, input } = await openDialog({ canvas, userEvent });
    await expect(dialog).toHaveAccessibleDescription("一覧に出る名前を入れてください。");
    await expect(input).toHaveValue("見本の一覧");
    await expect(canvas.getByRole("button", { name: "保存する" })).toHaveAttribute(
      "type",
      "submit",
    );
    await expect(canvas.getByRole("button", { name: "やめる" })).toBeVisible();
  },
};

/** 名前を直して保存する。前後の空白を除いた値で 1 回呼ばれ、閉じて、開くボタンにフォーカスが戻る。 */
export const Save: Story = {
  name: "開いて保存する",
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "名前を変える" });
    const { input } = await openDialog({ canvas, userEvent });

    await userEvent.clear(input);
    await userEvent.type(input, "  新しい一覧  ");
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));

    await expectClosed({ canvas });
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("新しい一覧");
    await expect(trigger).toHaveFocus();
  },
};

/** 空（空白だけ）では保存できない。誤りの文言が欄のそばに出て、欄の読み上げの説明に入る。 */
export const Invalid: Story = {
  name: "誤り",
  play: async ({ canvas, userEvent, args }) => {
    const { dialog, input } = await openDialog({ canvas, userEvent });

    await userEvent.clear(input);
    await userEvent.type(input, "   ");
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));

    await expect(await canvas.findByText("名前を入力してください")).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription("名前を入力してください");
    await expect(input).toHaveFocus();
    await expect(dialog).toBeVisible();
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

/** キーボードだけで使う。Tab は中を回り、Enter で保存でき、Esc で閉じる。 */
export const KeyboardOnly: Story = {
  name: "キーボードだけ",
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "名前を変える" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await canvas.findByRole("dialog", { name: "名前を変える" });
    await waitFor(() => expect(dialog).toBeVisible());
    const input = canvas.getByRole("textbox", { name: "名前" });
    const cancel = canvas.getByRole("button", { name: "やめる" });
    const save = canvas.getByRole("button", { name: "保存する" });
    await waitFor(() => expect(input).toHaveFocus());

    // Tab は、欄 → やめる → 保存する → 欄、と中を回る。
    await userEvent.tab();
    await expect(cancel).toHaveFocus();
    await userEvent.tab();
    await expect(save).toHaveFocus();
    await userEvent.tab();
    await expect(input).toHaveFocus();
    // Shift+Tab は、逆に回る。
    await userEvent.tab({ shift: true });
    await expect(save).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(cancel).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(input).toHaveFocus();

    // Esc で閉じる。保存はされない。
    await userEvent.keyboard("{Escape}");
    await expectClosed({ canvas });
    await expect(trigger).toHaveFocus();
    await expect(args.onSave).not.toHaveBeenCalled();

    // 欄で Enter を押すと、保存される。
    await userEvent.keyboard("{Enter}");
    const again = await canvas.findByRole("textbox", { name: "名前" });
    await waitFor(() => expect(again).toHaveFocus());
    await userEvent.clear(again);
    await userEvent.keyboard("別の一覧{Enter}");
    await expectClosed({ canvas });
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("別の一覧");
    await expect(trigger).toHaveFocus();
  },
};

/** やめると、直した値も誤りも捨てられる。もう一度開くと、いまの名前に戻っている。 */
export const Cancel: Story = {
  name: "やめる・もう一度開く",
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "名前を変える" });
    const first = await openDialog({ canvas, userEvent });

    await userEvent.clear(first.input);
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));
    await expect(await canvas.findByText("名前を入力してください")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "やめる" }));
    await expectClosed({ canvas });
    await expect(trigger).toHaveFocus();
    await expect(args.onSave).not.toHaveBeenCalled();

    const second = await openDialog({ canvas, userEvent });
    await expect(second.input).toHaveValue("見本の一覧");
    await expect(second.input).not.toHaveAttribute("aria-invalid");
    await expect(canvas.queryByText("名前を入力してください")).toBeNull();
  },
};

/** ダイアログの外（背景）を押すと閉じる。保存はされない。 */
export const OutsidePress: Story = {
  name: "外を押すと閉じる",
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const { input } = await openDialog({ canvas, userEvent });
    await userEvent.clear(input);
    await userEvent.type(input, "途中の名前");

    const backdrop = canvasElement.querySelector("[data-slot='dialog-backdrop']");
    if (!backdrop) throw new Error("ダイアログの背景が見つからない");
    await userEvent.click(backdrop);

    await expectClosed({ canvas });
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

let finishSaving: () => void = () => {};

/** 保存を待っている。終わるまで「保存する」は押せず、開いたまま。終わったら閉じる。 */
export const Pending: Story = {
  name: "保存を待っている",
  args: {
    onSave: fn(
      () =>
        new Promise<void>((resolve) => {
          finishSaving = resolve;
        }),
    ),
  },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "名前を変える" });
    const { dialog } = await openDialog({ canvas, userEvent });
    const save = canvas.getByRole("button", { name: "保存する" });

    await userEvent.click(save);
    await waitFor(() => expect(save).toBeDisabled());
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(dialog).toBeVisible();

    // 待っている間は、Esc でも閉じない。
    await userEvent.keyboard("{Escape}");
    await expect(dialog).toBeVisible();
    await expect(save).toBeDisabled();

    finishSaving();
    await expectClosed({ canvas });
    await expect(trigger).toHaveFocus();
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
};

/** 暗い表示で、開いている。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvas, userEvent }) => {
    const { input } = await openDialog({ canvas, userEvent });
    await expect(input).toHaveValue("見本の一覧");
  },
};

/** 暗い表示で、誤りが出ている。 */
export const DarkInvalid: Story = {
  name: "暗い表示の誤り",
  globals: { theme: "dark" },
  play: async ({ canvas, userEvent }) => {
    const { input } = await openDialog({ canvas, userEvent });
    await userEvent.clear(input);
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));
    await expect(await canvas.findByText("名前を入力してください")).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
  },
};
