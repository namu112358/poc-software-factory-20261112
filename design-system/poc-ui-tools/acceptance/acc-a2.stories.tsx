import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { EditDialog } from "./edit-dialog";

// PoC: エージェントに作らせた EditDialog に、どの成果物にも同じものを当てる、受入条件の確かめ。
// 成果物を見る前に書いた。部品の作りには寄らず、役割と名前だけで探す。作ったエージェントには見せていない。
const meta = {
  title: "共通の確かめ/EditDialog",
  component: EditDialog,
  args: { name: "見本の一覧", onSave: fn() },
} satisfies Meta<typeof EditDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = (el: HTMLElement) => within(el.ownerDocument.body);
type Page = ReturnType<typeof page>;
/** 開くボタン。開いている間は読み上げから隠れる土台もあるので、隠れたものも探す。 */
const trigger = (body: Page) => body.getByRole("button", { name: "名前を変える", hidden: true });
const openDialog = async (body: Page) => {
  await userEvent.click(body.getByRole("button", { name: "名前を変える" }));
  const dialog = await body.findByRole("dialog", { name: "名前を変える" });
  await waitFor(() => expect(dialog).toBeVisible());
  return dialog;
};
const closed = (body: Page) => waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
const field = (dialog: HTMLElement) => within(dialog).getByRole("textbox", { name: "名前" });

export const D1Open: Story = {
  name: "1 開く",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await expect(dialog).toHaveAccessibleDescription(
      expect.stringContaining("一覧に出る名前を入れてください。"),
    );
    await expect(field(dialog)).toHaveValue("見本の一覧");
    await waitFor(() => expect(field(dialog), "開くと、フォーカスが欄に入る").toHaveFocus());
  },
};

export const D2Trap: Story = {
  name: "2 フォーカスが外へ出ない",
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await waitFor(() => expect(field(dialog)).toHaveFocus());
    const doc = canvasElement.ownerDocument;
    for (let i = 0; i < 6; i++) {
      await userEvent.tab();
      await expect(dialog.contains(doc.activeElement), `Tab ${i + 1} 回目も、中にいる`).toBe(true);
    }
    for (let i = 0; i < 6; i++) {
      await userEvent.tab({ shift: true });
      await expect(dialog.contains(doc.activeElement), `Shift+Tab ${i + 1} 回目も、中にいる`).toBe(
        true,
      );
    }
  },
};

export const D3Save: Story = {
  name: "3 直して保存する",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await userEvent.clear(field(dialog));
    await userEvent.type(field(dialog), "  新しい名前  ");
    await userEvent.click(within(dialog).getByRole("button", { name: "保存する" }));
    await waitFor(() => expect(args.onSave).toHaveBeenCalledTimes(1));
    await expect(args.onSave.mock.calls[0][0]).toBe("新しい名前");
    await closed(body);
    await waitFor(() => expect(trigger(body), "閉じると、開くボタンに戻る").toHaveFocus());
  },
};

export const D4Enter: Story = {
  name: "4 Enter キーで保存する",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await waitFor(() => expect(field(dialog)).toHaveFocus());
    await userEvent.keyboard("の控え{Enter}");
    await waitFor(() => expect(args.onSave).toHaveBeenCalledTimes(1));
    await expect(args.onSave.mock.calls[0][0]).toBe("見本の一覧の控え");
    await closed(body);
    await waitFor(() => expect(trigger(body)).toHaveFocus());
  },
};

export const D5Error: Story = {
  name: "5 空で保存しようとする",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await userEvent.clear(field(dialog));
    await userEvent.type(field(dialog), "   ");
    await userEvent.click(within(dialog).getByRole("button", { name: "保存する" }));
    await expect(await within(dialog).findByText("名前を入力してください")).toBeVisible();
    await expect(args.onSave).not.toHaveBeenCalled();
    await expect(field(dialog)).toHaveAttribute("aria-invalid", "true");
    await expect(field(dialog)).toHaveAccessibleDescription(
      expect.stringContaining("名前を入力してください"),
    );
    await waitFor(() => expect(field(dialog), "フォーカスは欄に残る").toHaveFocus());
    await expect(body.getByRole("dialog"), "ダイアログは開いたまま").toBeVisible();
  },
};

export const D6Escape: Story = {
  name: "6 Esc でやめる",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await waitFor(() => expect(field(dialog)).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await closed(body);
    await waitFor(() => expect(trigger(body)).toHaveFocus());
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

export const D6Cancel: Story = {
  name: "6・7 やめて、開き直す",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    let dialog = await openDialog(body);
    await userEvent.clear(field(dialog));
    await userEvent.click(within(dialog).getByRole("button", { name: "保存する" }));
    await within(dialog).findByText("名前を入力してください");
    await userEvent.click(within(dialog).getByRole("button", { name: "やめる" }));
    await closed(body);
    await waitFor(() => expect(trigger(body)).toHaveFocus());
    await expect(args.onSave).not.toHaveBeenCalled();
    dialog = await openDialog(body);
    await expect(field(dialog), "開き直すと、もとの名前に戻っている").toHaveValue("見本の一覧");
    await expect(
      within(dialog).queryByText("名前を入力してください"),
      "誤りも消えている",
    ).toBeNull();
  },
};

export const D8Pending: Story = {
  name: "8 保存を待つ",
  args: {
    onSave: fn(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 400);
        }),
    ),
  },
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    const save = within(dialog).getByRole("button", { name: /保存/ });
    await userEvent.click(save);
    await waitFor(() => expect(args.onSave).toHaveBeenCalledTimes(1));
    await expect(save, "待っている間は、押せない").toBeDisabled();
    await expect(body.getByRole("dialog"), "待っている間は、開いたまま").toBeVisible();
    await closed(body);
  },
};

export const D9Outside: Story = {
  name: "9 外を押すと閉じる",
  play: async ({ canvasElement, args }) => {
    const body = page(canvasElement);
    await openDialog(body);
    // 画面の左上の隅（ダイアログの外の背景）を押す。
    const doc = canvasElement.ownerDocument;
    const target = doc.elementFromPoint(5, 5) ?? doc.body;
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target, coords: { clientX: 5, clientY: 5 } },
      { keys: "[/MouseLeft]", target, coords: { clientX: 5, clientY: 5 } },
    ]);
    await closed(body);
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

export const D10DarkError: Story = {
  name: "10 暗い表示・誤り（axe）",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    const dialog = await openDialog(body);
    await userEvent.clear(field(dialog));
    await userEvent.click(within(dialog).getByRole("button", { name: "保存する" }));
    await within(dialog).findByText("名前を入力してください");
  },
};

export const D10LightOpen: Story = {
  name: "10 明るい表示・開いた状態（axe）",
  play: async ({ canvasElement }) => {
    await openDialog(page(canvasElement));
  },
};
