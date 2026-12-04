import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, fn, mocked, screen, userEvent, waitFor } from "storybook/test";

import { EditDialog } from "./edit-dialog";

/**
 * 名前を変えるダイアログ（Base UI を土台にした `ui/dialog` で作ったもの）。
 * play の確かめは、利用者から見た振る舞い（開く・フォーカス・キーボード・読み上げの名前）だけにする。
 * axe は、play が終わったときの画面にかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "Base UI/ダイアログ",
  component: EditDialog,
  args: {
    name: "見本の一覧",
    onSave: fn(),
  },
} satisfies Meta<typeof EditDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

function getTrigger() {
  return screen.getByRole("button", { name: "名前を変える" });
}

/** ダイアログを開き、開く動きが終わるまで待つ（動きの途中は半透明で、axe が色を読み違えるため）。 */
async function openDialog() {
  await userEvent.click(getTrigger());
  const dialog = await screen.findByRole("dialog", { name: "名前を変える" });
  await waitFor(() => expect(dialog).toBeVisible());
  await waitFor(() => expect(dialog.getAnimations()).toHaveLength(0));
  return dialog;
}

function getInput() {
  return screen.getByRole("textbox", { name: "名前" });
}

async function expectClosed() {
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

/** 閉じている。開くボタンだけが見える。 */
export const Closed: Story = {
  name: "閉じている",
  play: async () => {
    await expect(getTrigger()).toBeVisible();
    await expect(screen.queryByRole("dialog")).toBeNull();
  },
};

/** 開くと、フォーカスが「名前」の欄に入る。欄には、いまの名前が入っている。 */
export const Open: Story = {
  name: "開いている",
  play: async () => {
    const dialog = await openDialog();
    await expect(dialog).toHaveAccessibleDescription("一覧に出る名前を入れてください。");
    const input = getInput();
    await expect(input).toHaveValue("見本の一覧");
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
    await expect(screen.getByRole("button", { name: "保存する" })).toHaveAttribute(
      "type",
      "submit",
    );
    await expect(screen.getByRole("button", { name: "やめる" })).toBeVisible();
  },
};

/** 名前を直して保存すると、前後の空白を除いた値で 1 回呼ばれ、閉じて、開くボタンにフォーカスが戻る。 */
export const Save: Story = {
  name: "開いて保存する",
  play: async ({ args }) => {
    await openDialog();
    const input = getInput();
    await userEvent.clear(input);
    await userEvent.type(input, "  新しい一覧　");
    await userEvent.click(screen.getByRole("button", { name: "保存する" }));

    await expectClosed();
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("新しい一覧");
    await waitFor(() => expect(getTrigger()).toHaveFocus());
  },
};

/** キーボードだけで、開く・中を回る・Enter キーで保存する・Esc キーでやめる、ができる。 */
export const Keyboard: Story = {
  name: "キーボードだけ",
  play: async ({ args }) => {
    const trigger = getTrigger();
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "名前を変える" });
    const input = getInput();
    const cancel = screen.getByRole("button", { name: "やめる" });
    const save = screen.getByRole("button", { name: "保存する" });
    await waitFor(() => expect(input).toHaveFocus());

    // Tab キーは、ダイアログの中を回る（外へ出ない）。
    await userEvent.tab();
    await expect(cancel).toHaveFocus();
    await userEvent.tab();
    await expect(save).toHaveFocus();
    await userEvent.tab();
    await waitFor(() => expect(input).toHaveFocus());
    await expect(dialog).toContainElement(document.activeElement as HTMLElement);

    // Shift+Tab キーは、逆に回る。
    await userEvent.tab({ shift: true });
    await waitFor(() => expect(save).toHaveFocus());
    await userEvent.tab({ shift: true });
    await expect(cancel).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(input).toHaveFocus();

    // Esc キーでやめる。保存はされず、開くボタンに戻る。
    await userEvent.keyboard("{Escape}");
    await expectClosed();
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(args.onSave).not.toHaveBeenCalled();

    // 「名前」の欄で Enter キーを押すと、保存される。
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "名前を変える" });
    await waitFor(() => expect(getInput()).toHaveFocus());
    await userEvent.keyboard("の控え{Enter}");
    await expectClosed();
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("見本の一覧の控え");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** 空のまま保存しようとすると、保存されず、欄のそばに誤りが出て、フォーカスは欄に残る。 */
export const Invalid: Story = {
  name: "誤り",
  play: async ({ args }) => {
    const dialog = await openDialog();
    const input = getInput();
    await userEvent.clear(input);
    await userEvent.type(input, "   ");
    await userEvent.click(screen.getByRole("button", { name: "保存する" }));

    await expect(await screen.findByText("名前を入力してください")).toBeVisible();
    await expect(args.onSave).not.toHaveBeenCalled();
    await expect(dialog).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription("名前を入力してください");
    await expect(input).toHaveFocus();
  },
};

/** Enter キーで保存しようとしたときも、同じ誤りが出る。直して保存すると、通る。 */
export const InvalidThenFixed: Story = {
  name: "誤りを直して保存する",
  play: async ({ args }) => {
    await openDialog();
    const input = getInput();
    await userEvent.clear(input);
    await userEvent.keyboard("{Enter}");
    await expect(await screen.findByText("名前を入力してください")).toBeVisible();
    await expect(input).toHaveFocus();
    await expect(args.onSave).not.toHaveBeenCalled();

    await userEvent.keyboard("直した一覧");
    await expect(screen.queryByText("名前を入力してください")).toBeNull();
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
    await userEvent.keyboard("{Enter}");
    await expectClosed();
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("直した一覧");
  },
};

/** 「やめる」・ダイアログの外、のどちらでも閉じる。保存はされず、開き直すと、欄も誤りも元に戻っている。 */
export const Cancel: Story = {
  name: "やめる・外を押す",
  play: async ({ args }) => {
    // 誤りを出してから「やめる」を押す。
    await openDialog();
    await userEvent.clear(getInput());
    await userEvent.click(screen.getByRole("button", { name: "保存する" }));
    await expect(await screen.findByText("名前を入力してください")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "やめる" }));
    await expectClosed();
    await waitFor(() => expect(getTrigger()).toHaveFocus());

    // 開き直すと、欄は元の名前で、誤りは消えている。
    await openDialog();
    await expect(getInput()).toHaveValue("見本の一覧");
    await expect(getInput()).not.toHaveAttribute("aria-invalid", "true");
    await expect(screen.queryByText("名前を入力してください")).toBeNull();

    // 名前を直してから、ダイアログの外（背景）を押す。
    await userEvent.type(getInput(), "の下書き");
    await userEvent.pointer({ keys: "[MouseLeft]", target: document.body, coords: { x: 5, y: 5 } });
    await expectClosed();

    await openDialog();
    await expect(getInput()).toHaveValue("見本の一覧");
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

/** `onSave` が Promise を返すと、終わるまで「保存する」は押せず、開いたまま。終わると閉じる。 */
export const Saving: Story = {
  name: "保存を待っている",
  play: async ({ args }) => {
    let finish = () => {};
    mocked(args.onSave).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );

    const dialog = await openDialog();
    const input = getInput();
    await userEvent.clear(input);
    await userEvent.type(input, "待っている一覧");
    const save = screen.getByRole("button", { name: "保存する" });
    await userEvent.click(save);

    await waitFor(() => expect(save).toBeDisabled());
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(args.onSave).toHaveBeenCalledWith("待っている一覧");
    await expect(dialog).toBeVisible();

    // 待っている間は、Esc キーでも閉じず、もう一度保存されることもない。
    await userEvent.keyboard("{Escape}");
    await expect(dialog).toBeVisible();
    await expect(args.onSave).toHaveBeenCalledTimes(1);

    finish();
    await expectClosed();
    await waitFor(() => expect(getTrigger()).toHaveFocus());
  },
};

/** 保存に失敗したとき（Promise が失敗で終わる）は、開いたままで、もう一度保存できる。 */
export const SaveFailed: Story = {
  name: "保存に失敗した",
  play: async ({ args }) => {
    mocked(args.onSave).mockImplementationOnce(() => Promise.reject(new Error("保存の失敗")));

    const dialog = await openDialog();
    const save = screen.getByRole("button", { name: "保存する" });
    await userEvent.click(save);

    await expect(await screen.findByText(/保存できませんでした/)).toBeVisible();
    await expect(dialog).toBeVisible();
    await waitFor(() => expect(save).toBeEnabled());
  },
};

/**
 * 暗い表示では、`.dark` を `<html>` に付ける（アプリでの付け方と同じ）。
 * ダイアログは `<body>` の直下に出るので、Story の枠に付けただけでは暗くならないため。
 */
function DarkRoot({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    document.documentElement.classList.add("dark");
    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, []);
  return children;
}

const withDarkRoot: Decorator = (Story) => (
  <DarkRoot>
    <Story />
  </DarkRoot>
);

/** 暗い表示。開いた状態で、文字と背景のコントラストを axe で確かめる。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  decorators: [withDarkRoot],
  play: async () => {
    const dialog = await openDialog();
    await expect(dialog.closest(".dark")).not.toBeNull();
    await waitFor(() => expect(getInput()).toHaveFocus());
  },
};

/** 暗い表示の誤り。誤りを出した状態で、axe で確かめる。 */
export const DarkInvalid: Story = {
  name: "暗い表示の誤り",
  globals: { theme: "dark" },
  decorators: [withDarkRoot],
  play: async () => {
    const dialog = await openDialog();
    await expect(dialog.closest(".dark")).not.toBeNull();
    const input = getInput();
    await userEvent.clear(input);
    await userEvent.click(screen.getByRole("button", { name: "保存する" }));
    await expect(await screen.findByText("名前を入力してください")).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveFocus();
  },
};
