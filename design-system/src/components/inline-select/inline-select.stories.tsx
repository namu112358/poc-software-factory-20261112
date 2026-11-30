import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { InlineSelect } from "./inline-select";

/**
 * InlineSelect は文の中に置く選択欄。文ごと <label> で包み、文を名前にする。
 * axe（アクセシビリティの検査）は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "部品/InlineSelect",
  component: InlineSelect,
  argTypes: {
    disabled: { control: "boolean" },
  },
  render: (args) => (
    <label className="text-base text-fg">
      状態を{" "}
      <InlineSelect defaultValue="" {...args}>
        <option value="">変えない</option>
        <option value="open">未対応</option>
        <option value="done">完了</option>
      </InlineSelect>{" "}
      に
    </label>
  ),
} satisfies Meta<typeof InlineSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ふつう。文が名前として読まれ、キーボードで選べる。 */
export const Default: Story = {
  name: "ふつう",
  play: async ({ canvas }) => {
    const select = canvas.getByRole("combobox", { name: /状態を/ });
    await expect(select).toHaveValue("");
    await userEvent.selectOptions(select, "done");
    await expect(select).toHaveValue("done");
  },
};

/** 押せない欄。選べない。 */
export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: /状態を/ })).toBeDisabled();
  },
};

/** 狭い画面（スマートフォン）。指で押せる 44px 以上の高さになり、文字は 16px になる。 */
export const Narrow: Story = {
  name: "狭い画面",
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    const select = canvas.getByRole("combobox", { name: /状態を/ });
    await expect(select.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(getComputedStyle(select).fontSize).toBe("16px");
  },
};

/** 暗い表示。文字と背景のコントラストを axe で確かめるために置く。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
};
