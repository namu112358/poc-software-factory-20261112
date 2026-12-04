import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { SortableList } from "./sortable-list";

const meta = {
  title: "ui-sdk（文書なし）/並べ替えられる一覧",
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

/** 画面に出ている項目の文言を、上から順に読む。 */
function orderOf(canvas: Canvas): (string | null)[] {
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
    await expect(orderOf(canvas), "はじめの並びは items の順").toEqual(["件名", "状態", "期日"]);
    for (const label of ["件名", "状態", "期日"]) {
      await expect(
        handleOf(canvas, label),
        `「${label}」のつまみは、つかんでいない`,
      ).toHaveAttribute("aria-pressed", "false");
    }
    await expect(canvas.getByRole("status"), "知らせの要素は、はじめは空").toBeEmptyDOMElement();

    // 受入条件 2: つかんでいないとき、↑・↓ では並びが変わらず、Tab で次のつまみへ移る。
    handleOf(canvas, "状態").focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowUp}");
    await expect(orderOf(canvas), "つかんでいないときは、矢印キーで並びが変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(handleOf(canvas, "状態"), "フォーカスは「状態」のつまみのまま").toHaveFocus();
    await userEvent.tab();
    await expect(handleOf(canvas, "期日"), "Tab キーで次の項目のつまみへ移る").toHaveFocus();
    await expect(args.onReorder, "onReorder は呼ばれない").not.toHaveBeenCalled();
  },
};

export const KeyboardReorder: Story = {
  name: "キーボードで並べ替える",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // 受入条件 3: Space → ↓ → Space。
    handleOf(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "状態"), "つかんでいる間は aria-pressed が true").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      canvas.getByRole("status"),
      "つかんだときに、知らせの文言が入る",
    ).toHaveTextContent("状態");

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(orderOf(canvas), "↓ キーで、その場で 1 つ下へ動く").toEqual(["件名", "期日", "状態"]),
    );
    await expect(handleOf(canvas, "状態"), "フォーカスは、動いた項目のつまみに残る").toHaveFocus();
    await expect(handleOf(canvas, "状態"), "動かした後も、つかんだまま").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // 受入条件 7: 知らせの文言に、項目の label と「<n> 番目」が入る。
    await expect(
      canvas.getByRole("status"),
      "動かしたときの知らせに「状態、3 番目」が入る",
    ).toHaveTextContent("状態、3 番目");
    await expect(args.onReorder, "置くまでは onReorder は呼ばれない").not.toHaveBeenCalled();

    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "状態"), "置いた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(orderOf(canvas), "並びが「件名・期日・状態」になる").toEqual([
      "件名",
      "期日",
      "状態",
    ]);
    await expect(args.onReorder, "onReorder が 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "onReorder に新しい並びの id が渡る").toHaveBeenCalledWith([
      "a",
      "c",
      "b",
    ]);
    await expect(handleOf(canvas, "状態"), "フォーカスは「状態」のつまみにある").toHaveFocus();
    await expect(canvas.getByRole("status"), "置いたときに、知らせの文言が入る").toHaveTextContent(
      "状態 を 3 番目に置きました。",
    );
  },
};

export const EnterKey: Story = {
  name: "Enter キーでつかむ・置く",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // 受入条件 4: Enter キーでも、つかむ・置くができる。
    handleOf(canvas, "期日").focus();
    await userEvent.keyboard("{Enter}");
    await expect(handleOf(canvas, "期日"), "Enter キーでつかめる").toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() =>
      expect(orderOf(canvas), "↑ キー 2 回で、いちばん上へ動く").toEqual(["期日", "件名", "状態"]),
    );
    await expect(
      canvas.getByRole("status"),
      "動かしたときの知らせに「期日、1 番目」が入る",
    ).toHaveTextContent("期日、1 番目");
    await userEvent.keyboard("{Enter}");
    await expect(handleOf(canvas, "期日"), "Enter キーで置ける").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(args.onReorder, "onReorder が 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "onReorder に新しい並びの id が渡る").toHaveBeenCalledWith([
      "c",
      "a",
      "b",
    ]);
    await expect(handleOf(canvas, "期日"), "フォーカスは「期日」のつまみにある").toHaveFocus();
  },
};

export const Cancel: Story = {
  name: "やめる",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // 受入条件 5: 動かした後に Esc を押すと、もとの並びに戻る。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(orderOf(canvas), "↓ キーで 1 つ下へ動く").toEqual(["状態", "件名", "期日"]),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(orderOf(canvas), "Esc キーで、つかむ前の並びに戻る").toEqual(["件名", "状態", "期日"]),
    );
    await expect(handleOf(canvas, "件名"), "やめた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(
      handleOf(canvas, "件名"),
      "フォーカスは、つかんでいた項目のつまみに残る",
    ).toHaveFocus();
    await expect(canvas.getByRole("status"), "やめたときに、知らせの文言が入る").toHaveTextContent(
      "件名 の並べ替えをやめました。",
    );
    await expect(args.onReorder, "onReorder は呼ばれない").not.toHaveBeenCalled();
  },
};

export const FocusLeaves: Story = {
  name: "フォーカスが外れたらやめる",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // つかんでいる間にフォーカスが外れたら、やめたのと同じに扱う（Tab キー）。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(orderOf(canvas), "つかんで 1 つ下へ動かす").toEqual(["状態", "件名", "期日"]),
    );
    await userEvent.tab();
    await waitFor(() =>
      expect(orderOf(canvas), "Tab キーでフォーカスが外れると、もとの並びに戻る").toEqual([
        "件名",
        "状態",
        "期日",
      ]),
    );
    await expect(
      handleOf(canvas, "件名"),
      "フォーカスが外れた後は aria-pressed が false",
    ).toHaveAttribute("aria-pressed", "false");
    await expect(handleOf(canvas, "件名"), "フォーカスは、つまみから外れている").not.toHaveFocus();

    // キーを使わずにフォーカスが別の所へ移ったときも、同じ。
    handleOf(canvas, "期日").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() =>
      expect(orderOf(canvas), "「期日」をつかんで 1 つ上へ動かす").toEqual([
        "件名",
        "期日",
        "状態",
      ]),
    );
    handleOf(canvas, "件名").focus();
    await waitFor(() =>
      expect(orderOf(canvas), "フォーカスが別のつまみへ移ると、もとの並びに戻る").toEqual([
        "件名",
        "状態",
        "期日",
      ]),
    );
    await expect(
      handleOf(canvas, "期日"),
      "フォーカスが移った後は aria-pressed が false",
    ).toHaveAttribute("aria-pressed", "false");
    await expect(handleOf(canvas, "件名"), "フォーカスは、移った先に残る").toHaveFocus();
    await expect(args.onReorder, "onReorder は呼ばれない").not.toHaveBeenCalled();
  },
};

export const Edges: Story = {
  name: "端でそれ以上は動かない",
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // いちばん下で ↓ を押しても、何も起きない。
    handleOf(canvas, "期日").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expect(orderOf(canvas), "いちばん下で ↓ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.keyboard(" ");

    // 受入条件 6: いちばん上で ↑ を押しても変わらず、そのまま置いても onReorder は呼ばれない。
    handleOf(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await expect(orderOf(canvas), "いちばん上で ↑ を押しても変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(handleOf(canvas, "件名"), "つかんだまま").toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    await expect(handleOf(canvas, "件名"), "置いた後は aria-pressed が false").toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(
      args.onReorder,
      "並びが変わっていないので onReorder は呼ばれない",
    ).not.toHaveBeenCalled();
    await expect(handleOf(canvas, "件名"), "フォーカスは「件名」のつまみにある").toHaveFocus();
  },
};

// 受入条件 8: つかんでいる間の画面で、axe の検査を受ける（play の後に検査が走る）。
export const Grabbed: Story = {
  name: "つかんでいる間",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    handleOf(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() =>
      expect(orderOf(canvas), "↑ キーで 1 つ上へ動く").toEqual(["状態", "件名", "期日"]),
    );
    await expect(handleOf(canvas, "状態"), "つかんだまま").toHaveAttribute("aria-pressed", "true");
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
};

export const DarkGrabbed: Story = {
  name: "暗い表示（つかんでいる間）",
  globals: { theme: "dark" },
  play: Grabbed.play,
};
