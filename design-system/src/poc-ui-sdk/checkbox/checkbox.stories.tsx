import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { Checkbox, CheckboxField } from "./checkbox";

/**
 * 名前は CheckboxField の label で付ける（箱と Label を `useId` の id で結び付ける）。
 * Docs のページに Story が並んでも、名前を押すと同じ Story の箱が切り替わる。
 * axe（アクセシビリティの検査）は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "PoC（UI SDK）/Checkbox",
  component: Checkbox,
  args: { defaultChecked: false },
  argTypes: {
    disabled: { control: "boolean" },
  },
  render: (args) => <CheckboxField label="通知を受け取る" {...args} />,
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** オフ。箱・名前・Space キーのどれでもオンになる。 */
export const Off: Story = {
  name: "オフ",
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "通知を受け取る" });
    await expect(box).not.toBeChecked();
    await userEvent.click(canvas.getByText("通知を受け取る"));
    await expect(box).toBeChecked();
    await userEvent.click(canvas.getByText("通知を受け取る"));
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await userEvent.click(box);
    await expect(box).not.toBeChecked();
    box.focus();
    await userEvent.keyboard(" ");
    await expect(box).toBeChecked();
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
  },
};

/** オン。 */
export const On: Story = {
  name: "オン",
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "通知を受け取る" });
    await expect(box).toBeChecked();
    await userEvent.click(canvas.getByText("通知を受け取る"));
    await expect(box).not.toBeChecked();
  },
};

/** 一部だけ選ばれている状態。見た目は横線、読み上げは「一部」（aria-checked="mixed"）。 */
export const Mixed: Story = {
  name: "一部だけ",
  args: { checked: "indeterminate" },
  render: (args) => <CheckboxField label="すべての項目を選ぶ" {...args} />,
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "すべての項目を選ぶ" });
    await expect(box).toHaveAttribute("aria-checked", "mixed");
  },
};

/** 状態を部品に任せる書き方（`defaultChecked="indeterminate"`）でも、地の色と横線の印が出る。 */
export const MixedUncontrolled: Story = {
  name: "一部だけ（状態を部品に任せる）",
  args: { defaultChecked: "indeterminate" },
  render: (args) => <CheckboxField label="すべての項目を選ぶ" {...args} />,
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "すべての項目を選ぶ" });
    await expect(box).toHaveAttribute("data-indeterminate");
    await expect(box).toHaveAttribute("aria-checked", "mixed");
    // トークン --color-brand の値を、同じ描画で背景色にして比べる。
    // 見本は箱と同じ親に置き、テーマ（Story の枠の data-theme）をそろえる。
    const probe = document.createElement("span");
    probe.className = "bg-brand";
    box.parentElement!.appendChild(probe);
    const brand = getComputedStyle(probe).backgroundColor;
    probe.remove();
    await expect(getComputedStyle(box).backgroundColor).toBe(brand);
    const dash = box.querySelectorAll("svg")[1];
    await expect(getComputedStyle(dash).display).not.toBe("none");
    await userEvent.click(box);
    await expect(box).toHaveAttribute("data-checked");
    await expect(box).not.toHaveAttribute("data-indeterminate");
    await expect(box).toHaveAttribute("aria-checked", "true");
    await expect(getComputedStyle(dash).display).toBe("none");
  },
};

/**
 * フォームで送る。`name` と `value` を渡すと、オンのときだけフォームの値として送られる（ブラウザ標準のチェックボックスと同じ）。
 * 同じ `name` の箱を並べると、オンの箱の `value` がすべて送られる。
 */
export const InForm: Story = {
  name: "フォームで送る",
  render: () => (
    <form aria-label="見本のフォーム" className="flex flex-col gap-2">
      <CheckboxField label="お知らせ" name="topic" value="news" />
      <CheckboxField label="報告" name="topic" value="report" defaultChecked />
    </form>
  ),
  play: async ({ canvas }) => {
    const form = canvas.getByRole("form", { name: "見本のフォーム" }) as HTMLFormElement;
    await expect(new FormData(form).getAll("topic")).toEqual(["report"]);
    await userEvent.click(canvas.getByRole("checkbox", { name: "お知らせ" }));
    await expect(new FormData(form).getAll("topic")).toEqual(["news", "report"]);
    await userEvent.click(canvas.getByRole("checkbox", { name: "報告" }));
    await expect(new FormData(form).getAll("topic")).toEqual(["news"]);
  },
};

/** 押せない状態。クリックしても Space キーでも切り替わらない。 */
export const Disabled: Story = {
  name: "押せない",
  args: { disabled: true },
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "通知を受け取る" });
    await expect(box).toBeDisabled();
    await userEvent.click(canvas.getByText("通知を受け取る"));
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(box).not.toBeChecked();
    box.focus();
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
  },
};

/**
 * 狭い画面（スマートフォン）。箱の見た目は 16px のまま、押せる範囲が 44px 角に広がる
 * （箱の外側 10px の所を押しても、箱に当たる）。
 */
export const Narrow: Story = {
  name: "狭い画面",
  globals: { viewport: { value: "mobile1" } },
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: "通知を受け取る" });
    const rect = box.getBoundingClientRect();
    await expect(rect.width).toBeLessThan(20);
    const y = rect.top + rect.height / 2;
    await expect(document.elementFromPoint(rect.left - 10, y)).toBe(box);
    await expect(document.elementFromPoint(rect.left + rect.width / 2, rect.top - 10)).toBe(box);
    // 押せる範囲（::after）は 44px 角以上。
    const after = getComputedStyle(box, "::after");
    await expect(parseFloat(after.width)).toBeGreaterThanOrEqual(44);
    await expect(parseFloat(after.height)).toBeGreaterThanOrEqual(44);
  },
};

/** 暗い表示。オンの状態で、文字と背景のコントラストを axe で確かめる。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  args: { defaultChecked: true },
};
