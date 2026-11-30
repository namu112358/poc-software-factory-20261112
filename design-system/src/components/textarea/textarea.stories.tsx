import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { Textarea } from "./textarea";

/**
 * Textarea は複数行の入力欄。名前は Label で付ける。
 * axe（アクセシビリティの検査）は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "部品/Textarea",
  component: Textarea,
  args: {
    label: "メモ",
  },
  argTypes: {
    disabled: { control: "boolean" },
    required: { control: "boolean" },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ふつうの入力欄。Tab でフォーカスが入り、改行を含む文を入れられる。 */
export const Default: Story = {
  name: "ふつう",
  play: async ({ canvas }) => {
    await userEvent.tab();
    const textarea = canvas.getByRole("textbox", { name: "メモ" });
    await expect(textarea).toHaveFocus();
    await userEvent.type(textarea, "1 行目{enter}2 行目");
    await expect(textarea).toHaveValue("1 行目\n2 行目");
  },
};

/** 補足つき。補足は欄の説明として読み上げられる。 */
export const WithDescription: Story = {
  name: "補足つき",
  args: { description: "1000 文字まで。" },
  play: async ({ canvas }) => {
    const textarea = canvas.getByRole("textbox", { name: "メモ" });
    await expect(textarea).toHaveAccessibleDescription("1000 文字まで。");
  },
};

/** 誤りのある欄。赤い枠になり、誤りの文言が欄の説明として読み上げられる。 */
export const Invalid: Story = {
  name: "誤り",
  args: { error: "メモは 1000 文字以内で入力してください。" },
  play: async ({ canvas }) => {
    const textarea = canvas.getByRole("textbox", { name: "メモ" });
    await expect(textarea).toHaveAttribute("aria-invalid", "true");
    await expect(textarea).toHaveAccessibleDescription("メモは 1000 文字以内で入力してください。");
  },
};

/** 押せない欄。入力できない。 */
export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvas }) => {
    const textarea = canvas.getByRole("textbox", { name: "メモ" });
    await expect(textarea).toBeDisabled();
    await userEvent.type(textarea, "入力できない");
    await expect(textarea).toHaveValue("");
  },
};

/** 暗い表示。文字と背景のコントラストを axe で確かめるために置く。補足と誤りの両方を出す。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  args: { description: "1000 文字まで。", error: "メモは 1000 文字以内で入力してください。" },
};
