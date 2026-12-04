import { Button as BaseButton } from "@base/ui/button";
import {
  Dialog as BaseDialog,
  DialogContent as BaseDialogContent,
  DialogDescription as BaseDialogDescription,
  DialogTitle as BaseDialogTitle,
  DialogTrigger as BaseDialogTrigger,
} from "@base/ui/dialog";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button as SdkButton } from "@uisdk/ui/button";
import {
  Dialog as SdkDialog,
  DialogContent as SdkDialogContent,
  DialogDescription as SdkDialogDescription,
  DialogTitle as SdkDialogTitle,
  DialogTrigger as SdkDialogTrigger,
} from "@uisdk/ui/dialog";
import { expect, userEvent, waitFor, within } from "storybook/test";

// 土台の確かめ: CLI が出した部品が、両方の土台で描けて、テーマの色が付くこと。
const meta = { title: "土台の確かめ" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const BaseUi: Story = {
  name: "Base UI の版",
  render: () => (
    <BaseDialog>
      <BaseDialogTrigger render={<BaseButton />}>開く</BaseDialogTrigger>
      <BaseDialogContent>
        <BaseDialogTitle>確かめ</BaseDialogTitle>
        <BaseDialogDescription>ダイアログの見本です。</BaseDialogDescription>
      </BaseDialogContent>
    </BaseDialog>
  ),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const button = body.getByRole("button", { name: "開く" });
    await expect(getComputedStyle(button).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    await userEvent.click(button);
    const dialog = await body.findByRole("dialog", { name: "確かめ" });
    // 開く動きの最初のコマは透明なので、見えるまで待つ。
    await waitFor(() => expect(dialog).toBeVisible());
  },
};

export const UiSdk: Story = {
  name: "ui-sdk の版",
  render: () => (
    <SdkDialog>
      <SdkDialogTrigger render={<SdkButton />}>開く</SdkDialogTrigger>
      <SdkDialogContent>
        <SdkDialogTitle>確かめ</SdkDialogTitle>
        <SdkDialogDescription>ダイアログの見本です。</SdkDialogDescription>
      </SdkDialogContent>
    </SdkDialog>
  ),
  play: BaseUi.play,
};
