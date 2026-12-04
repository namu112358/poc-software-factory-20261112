import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { SortableList } from "./sortable-list";

const meta = {
  title: "Base UI（文書なし）/並べ替えられる一覧",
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
function labelsInOrder(canvas: Canvas): string[] {
  const list = canvas.getByRole("list", { name: "表示する列" });
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

function handleOf(canvas: Canvas, label: string): HTMLElement {
  return canvas.getByRole("button", { name: `${label} を並べ替える` });
}

export const Default: Story = {
  name: "ふつう",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // 受入条件 1: 役割と読み上げの名前で見つかり、はじめの並びは items の順。
    await expect(labelsInOrder(canvas), "はじめの並びは items の順").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    for (const label of ["件名", "状態", "期日"]) {
      await expect(
        handleOf(canvas, label),
        `「${label}」のつまみは、つかんでいない`,
      ).toHaveAttribute("aria-pressed", "false");
    }
    await expect(canvas.getByRole("status"), "知らせの要素は、はじめは空").toBeEmptyDOMElement();

    // 受入条件 2: つかんでいないときは、↑・↓ で並びが変わらず、Tab で次のつまみへ移る。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard("{ArrowDown}{ArrowUp}");
    await expect(labelsInOrder(canvas), "つかんでいないときは、並びが変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.tab();
    await expect(handleOf(canvas, "状態"), "Tab で次の項目のつまみへ移る").toHaveFocus();
    await expect(args.onReorder, "onReorder は呼ばれない").not.toHaveBeenCalled();
  },
};

export const ReorderWithKeyboard: Story = {
  name: "キーボードで並べ替える",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const status = canvas.getByRole("status");

    // 受入条件 3: Space → ↓ → Space。
    handleOf(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "状態"), "つかんでいる間は aria-pressed が true").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(status, "つかんだことを知らせる").toHaveTextContent("状態 をつかみました");

    await userEvent.keyboard("{ArrowDown}");
    await expect(labelsInOrder(canvas), "↓ で 1 つ下へ動く").toEqual(["件名", "期日", "状態"]);
    await expect(handleOf(canvas, "状態"), "フォーカスは動いた項目のつまみに残る").toHaveFocus();
    // 受入条件 7: 動かすと、項目の label と「<n> 番目」が知らされる。
    await expect(status, "動かした項目の名前を知らせる").toHaveTextContent("状態");
    await expect(status, "動かした先の順番を知らせる").toHaveTextContent("3 番目");
    await expect(args.onReorder, "置くまでは onReorder は呼ばれない").not.toHaveBeenCalled();

    await userEvent.keyboard(" ");
    await expect(labelsInOrder(canvas), "置いた後の並び").toEqual(["件名", "期日", "状態"]);
    await expect(args.onReorder, "onReorder は 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "onReorder に新しい並びの id が渡る").toHaveBeenCalledWith([
      "a",
      "c",
      "b",
    ]);
    await expect(handleOf(canvas, "状態"), "置いた後もフォーカスはつまみにある").toHaveFocus();
    await expect(handleOf(canvas, "状態"), "置いた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(status, "置いたことを知らせる").toHaveTextContent("状態 を 3 番目に置きました");
  },
};

export const ReorderWithEnter: Story = {
  name: "Enter キーで並べ替える",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const status = canvas.getByRole("status");

    // 受入条件 4: Enter キーでも、つかむ・置くができる。
    handleOf(canvas, "期日").focus();
    await userEvent.keyboard("{Enter}");
    await expect(handleOf(canvas, "期日"), "Enter でつかめる").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    await expect(labelsInOrder(canvas), "↑ を 2 回で、いちばん上へ動く").toEqual([
      "期日",
      "件名",
      "状態",
    ]);
    await expect(status, "動かした先の順番を知らせる").toHaveTextContent("期日、1 番目");
    await userEvent.keyboard("{Enter}");
    await expect(handleOf(canvas, "期日"), "Enter で置ける").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(args.onReorder, "onReorder は 1 回だけ呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "onReorder に新しい並びの id が渡る").toHaveBeenCalledWith([
      "c",
      "a",
      "b",
    ]);
    await expect(handleOf(canvas, "期日"), "フォーカスはつまみに残る").toHaveFocus();
  },
};

export const Cancel: Story = {
  name: "やめる",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const status = canvas.getByRole("status");

    // 受入条件 5: 動かした後に Esc で、もとの並びに戻る。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(labelsInOrder(canvas), "↓ を 2 回で、いちばん下へ動く").toEqual([
      "状態",
      "期日",
      "件名",
    ]);
    await userEvent.keyboard("{Escape}");
    await expect(labelsInOrder(canvas), "Esc で、もとの並びに戻る").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(
      handleOf(canvas, "件名"),
      "フォーカスはつかんでいた項目のつまみに残る",
    ).toHaveFocus();
    await expect(handleOf(canvas, "件名"), "やめた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(status, "やめたことを知らせる").toHaveTextContent("件名 の並べ替えをやめました");

    // つかんでいる間にフォーカスが外れたら、やめたのと同じに扱う。
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowDown}");
    await expect(labelsInOrder(canvas), "↓ で 1 つ下へ動く").toEqual(["状態", "件名", "期日"]);
    await userEvent.tab();
    await expect(labelsInOrder(canvas), "フォーカスが外れると、もとの並びに戻る").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(
      handleOf(canvas, "件名"),
      "フォーカスが外れると、つかむのをやめる",
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      handleOf(canvas, "期日"),
      "フォーカスは、Tab で移った先のつまみにある",
    ).toHaveFocus();
    await expect(args.onReorder, "やめたときは onReorder は呼ばれない").not.toHaveBeenCalled();
  },
};

export const Edges: Story = {
  name: "端では動かない",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // 受入条件 6: いちばん上で ↑ を押しても変わらず、そのまま置いても onReorder は呼ばれない。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await expect(labelsInOrder(canvas), "いちばん上で ↑ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "件名"), "置いた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // いちばん下で ↓ を押しても変わらない。
    handleOf(canvas, "期日").focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowDown}");
    await expect(labelsInOrder(canvas), "いちばん下で ↓ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.keyboard("{Enter}");
    await expect(
      args.onReorder,
      "並びが変わっていなければ onReorder は呼ばれない",
    ).not.toHaveBeenCalled();
  },
};

export const Grabbed: Story = {
  name: "つかんでいる間",
  // axe の検査は play の後に走るので、つかんだままで終える（受入条件 8）。
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    handleOf(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect(handleOf(canvas, "状態"), "つかんだままでいる").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(handleOf(canvas, "状態"), "フォーカスはつまみにある").toHaveFocus();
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
