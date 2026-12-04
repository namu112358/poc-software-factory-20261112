import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { SortableList } from "./sortable-list";

const meta = {
  title: "Base UI/並べ替えられる一覧",
  component: SortableList,
  args: {
    label: "表示する列",
    items: [
      { id: "a", label: "件名" },
      { id: "b", label: "状態" },
      { id: "c", label: "期日" },
    ],
    onReorder: fn(),
  },
} satisfies Meta<typeof SortableList>;
export default meta;
type Story = StoryObj<typeof meta>;

type Canvas = ReturnType<typeof within>;

/** 一覧の項目の文言を、画面の並びの順で返す。 */
function labelsOf(canvas: Canvas) {
  const list = canvas.getByRole("list", { name: "表示する列" });
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

function handleOf(canvas: Canvas, label: string) {
  return canvas.getByRole("button", { name: `${label} を並べ替える` });
}

/** つまみにフォーカスして、キーを順に押す。 */
async function press(canvas: Canvas, label: string, keys: string) {
  handleOf(canvas, label).focus();
  await userEvent.keyboard(keys);
}

export const Default: Story = {
  name: "ふつう",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(labelsOf(canvas), "はじめの並びは items の順").toEqual(["件名", "状態", "期日"]);
    await expect(canvas.getByRole("status"), "知らせの要素が 1 つある").toBeInTheDocument();
    for (const label of ["件名", "状態", "期日"]) {
      await expect(handleOf(canvas, label), "つかんでいないつまみ").toHaveAttribute(
        "aria-pressed",
        "false",
      );
    }

    await press(canvas, "件名", "{ArrowDown}{ArrowUp}{ArrowDown}");
    await expect(labelsOf(canvas), "つかんでいないときは、↑・↓ で並びが変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.tab();
    await expect(handleOf(canvas, "状態"), "Tab キーで次の項目のつまみへ移る").toHaveFocus();
    await expect(args.onReorder, "並べ替えていないので呼ばれない").not.toHaveBeenCalled();
  },
};

export const KeyboardReorder: Story = {
  name: "キーボードで並べ替える（Space）",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const handle = handleOf(canvas, "状態");

    await press(canvas, "状態", " ");
    await expect(handle, "つかんでいる間は aria-pressed が true").toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await userEvent.keyboard("{ArrowDown}");
    await expect(labelsOf(canvas), "↓ で 1 つ下へ動く").toEqual(["件名", "期日", "状態"]);
    await expect(handle, "フォーカスは動いた項目のつまみに残る").toHaveFocus();
    await expect(canvas.getByRole("status"), "知らせに項目の名前と順番が入る").toHaveTextContent(
      "状態、3 番目",
    );
    await expect(args.onReorder, "置くまでは呼ばれない").not.toHaveBeenCalled();

    await userEvent.keyboard(" ");
    await expect(labelsOf(canvas), "置いた後の並び").toEqual(["件名", "期日", "状態"]);
    await expect(args.onReorder, "新しい並びで 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "新しい並びの id").toHaveBeenCalledWith(["a", "c", "b"]);
    await expect(handle, "置いた後もフォーカスは同じつまみ").toHaveFocus();
    await expect(handle, "置いた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
  },
};

export const KeyboardReorderWithEnter: Story = {
  name: "キーボードで並べ替える（Enter）",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const handle = handleOf(canvas, "期日");

    await press(canvas, "期日", "{Enter}");
    await expect(handle, "Enter キーでつかむ").toHaveAttribute("aria-pressed", "true");

    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await expect(labelsOf(canvas), "↑ を 2 回で、いちばん上へ").toEqual(["期日", "件名", "状態"]);
    await expect(canvas.getByRole("status"), "知らせに項目の名前と順番が入る").toHaveTextContent(
      "期日、1 番目",
    );

    await userEvent.keyboard("{Enter}");
    await expect(handle, "Enter キーで置く").toHaveAttribute("aria-pressed", "false");
    await expect(args.onReorder, "新しい並びで 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "新しい並びの id").toHaveBeenCalledWith(["c", "a", "b"]);
    await expect(handle, "フォーカスは同じつまみ").toHaveFocus();
  },
};

export const Cancel: Story = {
  name: "やめる（Esc・フォーカスが外れる）",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const handle = handleOf(canvas, "状態");

    await press(canvas, "状態", " {ArrowDown}");
    await expect(labelsOf(canvas), "動かした後の並び").toEqual(["件名", "期日", "状態"]);
    await userEvent.keyboard("{Escape}");
    await expect(labelsOf(canvas), "Esc で、もとの並びに戻る").toEqual(["件名", "状態", "期日"]);
    await expect(handle, "フォーカスは、つかんでいたつまみに残る").toHaveFocus();
    await expect(handle, "やめた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(canvas.getByRole("status"), "やめたことを知らせる").toHaveTextContent(
      "やめました",
    );

    await userEvent.keyboard(" {ArrowUp}");
    await expect(labelsOf(canvas), "もう一度つかんで上へ").toEqual(["状態", "件名", "期日"]);
    await userEvent.tab();
    await expect(labelsOf(canvas), "フォーカスが外れると、もとの並びに戻る").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(handle, "フォーカスが外れた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(handleOf(canvas, "件名"), "フォーカスは、移った先のつまみにある").toHaveFocus();
    await expect(args.onReorder, "やめたときは呼ばれない").not.toHaveBeenCalled();
  },
};

export const Edges: Story = {
  name: "端では動かない",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await press(canvas, "件名", " {ArrowUp}");
    await expect(labelsOf(canvas), "いちばん上で ↑ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "件名"), "置いた").toHaveAttribute("aria-pressed", "false");

    await press(canvas, "期日", "{Enter}{ArrowDown}{Enter}");
    await expect(labelsOf(canvas), "いちばん下で ↓ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(args.onReorder, "並びが変わっていないので呼ばれない").not.toHaveBeenCalled();
  },
};

export const Grabbed: Story = {
  name: "つかんでいる間",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await press(canvas, "状態", " ");
    await expect(handleOf(canvas, "状態"), "つかんでいる").toHaveAttribute("aria-pressed", "true");
    await expect(handleOf(canvas, "件名"), "ほかのつまみは、つかんでいない").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(canvas.getByRole("status"), "つかんだことを知らせる").toHaveTextContent(
      "状態 をつかみました",
    );
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: Default.play,
};

export const DarkGrabbed: Story = {
  name: "暗い表示（つかんでいる間）",
  globals: { theme: "dark" },
  play: Grabbed.play,
};
