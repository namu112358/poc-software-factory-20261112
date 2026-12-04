import type { Meta, StoryObj } from "@storybook/react-vite";
import { checkPattern } from "@ui-sdk/core/testing";
import { expect } from "storybook/test";

import { Checkbox as BaseCheckbox } from "../../components/checkbox/checkbox";
import {
  Tabs as BaseTabs,
  TabsContent as BaseTabsContent,
  TabsList as BaseTabsList,
  TabsTrigger as BaseTabsTrigger,
} from "../../components/tabs/tabs";
import { Checkbox } from "../checkbox/checkbox";
import { ConfirmDialog } from "../confirm-dialog/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../tabs/tabs";

/**
 * PoC: UI SDK のテストの補助（`@ui-sdk/core/testing` の `checkPattern`）の確かめ。
 * WAI-ARIA の作法（役割・名前・状態・キーボード）を 1 行で検査する。
 * UI SDK で作った部品だけでなく、いまの部品（Base UI）にも当てられるかを見る。
 */
const meta = {
  title: "PoC（UI SDK）/作法の検査",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** 検査の結果を、落とさずに文として受け取る（どちらの土台でも同じ形で比べるため）。 */
const problems = async (element: Element, pattern: Parameters<typeof checkPattern>[1]) => {
  try {
    await checkPattern(element as HTMLElement, pattern);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

export const TabsPattern: Story = {
  name: "タブ",
  render: () => (
    <div className="flex flex-col gap-6">
      <div data-testid="ui-sdk">
        <Tabs defaultValue="a">
          <TabsList aria-label="見本の切り替え（UI SDK）">
            <TabsTrigger value="a">ひとつめ</TabsTrigger>
            <TabsTrigger value="b">ふたつめ</TabsTrigger>
          </TabsList>
          <TabsContent value="a">ひとつめの中身</TabsContent>
          <TabsContent value="b">ふたつめの中身</TabsContent>
        </Tabs>
      </div>
      <div data-testid="base-ui">
        <BaseTabs defaultValue="a">
          <BaseTabsList aria-label="見本の切り替え（Base UI）">
            <BaseTabsTrigger value="a">ひとつめ</BaseTabsTrigger>
            <BaseTabsTrigger value="b">ふたつめ</BaseTabsTrigger>
          </BaseTabsList>
          <BaseTabsContent value="a">ひとつめの中身</BaseTabsContent>
          <BaseTabsContent value="b">ふたつめの中身</BaseTabsContent>
        </BaseTabs>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(await problems(canvas.getByTestId("ui-sdk"), "tabs"), "UI SDK のタブ").toBe("");
    await expect(await problems(canvas.getByTestId("base-ui"), "tabs"), "Base UI のタブ").toBe("");
  },
};

export const CheckboxPattern: Story = {
  name: "チェックボックス",
  render: () => (
    <div className="flex flex-col gap-6">
      <div data-testid="ui-sdk">
        <Checkbox aria-label="見本の箱（UI SDK）" />
      </div>
      <div data-testid="base-ui">
        <BaseCheckbox aria-label="見本の箱（Base UI）" />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(await problems(canvas.getByTestId("ui-sdk"), "checkbox"), "UI SDK の箱").toBe("");
    await expect(await problems(canvas.getByTestId("base-ui"), "checkbox"), "Base UI の箱").toBe(
      "",
    );
  },
};

export const DialogPattern: Story = {
  name: "確認のダイアログ",
  render: () => (
    <ConfirmDialog
      trigger="項目を削除"
      title="この項目を削除しますか？"
      description="削除すると、元に戻せません。"
      confirmLabel="削除する"
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "項目を削除" }));
    const dialog = await canvas.findByRole("alertdialog");
    await expect(await problems(dialog, "alertdialog"), "確認のダイアログ").toBe("");
  },
};
