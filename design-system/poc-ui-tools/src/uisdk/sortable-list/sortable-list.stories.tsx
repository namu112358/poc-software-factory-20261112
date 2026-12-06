import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

import { SortableList } from "./sortable-list";

const meta = {
  title: "ui-sdk/並べ替えられる一覧",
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

function setup(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const list = canvas.getByRole("list", { name: "表示する列" });
  return {
    list,
    status: canvas.getByRole("status"),
    handle: (label: string) => within(list).getByRole("button", { name: `${label} を並べ替える` }),
    order: () =>
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
  };
}

async function expectOrder(order: () => (string | null)[], expected: string[]) {
  await waitFor(() => expect(order(), "一覧の並び").toEqual(expected));
}

export const Default: Story = {
  name: "ふつう",
  play: async ({ canvasElement, args }) => {
    const { handle, order, status } = setup(canvasElement);

    await expect(order(), "はじめの並びは items の順").toEqual(["件名", "状態", "期日"]);
    for (const label of ["件名", "状態", "期日"]) {
      await expect(handle(label), `${label} のつまみは、つかんでいない`).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    }
    await expect(
      within(canvasElement.ownerDocument.body).getAllByRole("status"),
      "role=status の要素は 1 つだけ",
    ).toHaveLength(1);
    await expect(status, "はじめは、知らせの文言が無い").toBeEmptyDOMElement();

    handle("件名").focus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowDown}");
    await expect(order(), "つかんでいないときは、矢印キーで並びが変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.tab();
    await expect(handle("状態"), "Tab キーで、次の項目のつまみへ移る").toHaveFocus();
    await expect(args.onReorder, "並べ替えていないので、呼ばれない").not.toHaveBeenCalled();
  },
};

export const KeyboardReorder: Story = {
  name: "キーボードで並べ替える",
  play: async ({ canvasElement, args }) => {
    const { handle, order, status } = setup(canvasElement);

    handle("状態").focus();
    await userEvent.keyboard(" ");
    await waitFor(() =>
      expect(handle("状態"), "Space キーでつかむ").toHaveAttribute("aria-pressed", "true"),
    );
    await expect(status, "つかんだことを知らせる").toHaveTextContent("状態 をつかみました");

    await userEvent.keyboard("{ArrowDown}");
    await expectOrder(order, ["件名", "期日", "状態"]);
    await waitFor(() =>
      expect(handle("状態"), "動いた項目のつまみにフォーカスが残る").toHaveFocus(),
    );
    await expect(status, "動かした項目と位置を知らせる").toHaveTextContent("状態、3 番目");
    await expect(args.onReorder, "置くまでは、呼ばれない").not.toHaveBeenCalled();

    await userEvent.keyboard("{ArrowDown}");
    await expectOrder(order, ["件名", "期日", "状態"]);

    await userEvent.keyboard(" ");
    await waitFor(() =>
      expect(handle("状態"), "Space キーで置く").toHaveAttribute("aria-pressed", "false"),
    );
    await expectOrder(order, ["件名", "期日", "状態"]);
    await expect(args.onReorder, "確定で 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "新しい並びの id が渡る").toHaveBeenCalledWith(["a", "c", "b"]);
    await waitFor(() => expect(handle("状態"), "置いた後もフォーカスが残る").toHaveFocus());
    await expect(status, "置いたことを知らせる").toHaveTextContent("状態 を 3 番目に置きました");

    // Enter キーでも、つかむ・置くができる。
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(handle("状態"), "Enter キーでつかむ").toHaveAttribute("aria-pressed", "true"),
    );
    await userEvent.keyboard("{ArrowUp}");
    await expectOrder(order, ["件名", "状態", "期日"]);
    await expect(status, "動かした項目と位置を知らせる").toHaveTextContent("状態、2 番目");
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(handle("状態"), "Enter キーで置く").toHaveAttribute("aria-pressed", "false"),
    );
    await expect(args.onReorder, "2 回目の確定で、もう 1 回呼ばれる").toHaveBeenCalledTimes(2);
    await expect(args.onReorder, "新しい並びの id が渡る").toHaveBeenLastCalledWith([
      "a",
      "b",
      "c",
    ]);
    await waitFor(() => expect(handle("状態"), "フォーカスが残る").toHaveFocus());
  },
};

export const Cancel: Story = {
  name: "やめる",
  play: async ({ canvasElement, args }) => {
    const { handle, order, status } = setup(canvasElement);

    // Esc キーでやめる。
    handle("状態").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expectOrder(order, ["件名", "期日", "状態"]);
    await userEvent.keyboard("{Escape}");
    await expectOrder(order, ["件名", "状態", "期日"]);
    await waitFor(() =>
      expect(handle("状態"), "やめると、つかんでいない状態に戻る").toHaveAttribute(
        "aria-pressed",
        "false",
      ),
    );
    await waitFor(() =>
      expect(handle("状態"), "つかんでいた項目のつまみにフォーカスが残る").toHaveFocus(),
    );
    await expect(status, "やめたことを知らせる").toHaveTextContent("状態 の並べ替えをやめました");

    // いちばん上で ↑ を押しても動かない。そのまま置いても、呼ばれない。
    handle("件名").focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(handle("件名")).toHaveAttribute("aria-pressed", "true"));
    await userEvent.keyboard("{ArrowUp}");
    await expect(order(), "いちばん上で ↑ を押しても、並びは変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await userEvent.keyboard(" ");
    await waitFor(() => expect(handle("件名")).toHaveAttribute("aria-pressed", "false"));

    // Tab キーでフォーカスが外れたら、やめたのと同じ。
    handle("件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await expectOrder(order, ["状態", "件名", "期日"]);
    await userEvent.tab();
    await expectOrder(order, ["件名", "状態", "期日"]);
    await waitFor(() => expect(handle("件名")).toHaveAttribute("aria-pressed", "false"));
    await expect(handle("件名"), "フォーカスは、つまみから外れている").not.toHaveFocus();

    // キー以外でフォーカスが外れても、やめたのと同じ。
    handle("期日").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await expectOrder(order, ["件名", "期日", "状態"]);
    handle("件名").focus();
    await expectOrder(order, ["件名", "状態", "期日"]);
    await waitFor(() => expect(handle("期日")).toHaveAttribute("aria-pressed", "false"));

    await expect(args.onReorder, "やめたときは、呼ばれない").not.toHaveBeenCalled();
  },
};

export const PointerDrag: Story = {
  name: "ポインターで並べ替える",
  play: async ({ canvasElement, args }) => {
    const { handle, order, list } = setup(canvasElement);

    const grip = handle("件名");
    const from = grip.getBoundingClientRect();
    const last = list.getBoundingClientRect();
    const x = from.left + from.width / 2;
    const startY = from.top + from.height / 2;
    const pointer = { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 };

    await fireEvent.pointerDown(grip, { ...pointer, clientX: x, clientY: startY });
    await fireEvent.pointerMove(grip, { ...pointer, clientX: x, clientY: startY + 8 });
    await fireEvent.pointerMove(grip, { ...pointer, clientX: x, clientY: last.bottom - 2 });
    await expectOrder(order, ["状態", "期日", "件名"]);
    await fireEvent.pointerUp(grip, {
      ...pointer,
      buttons: 0,
      clientX: x,
      clientY: last.bottom - 2,
    });

    await waitFor(() => expect(handle("件名")).toHaveAttribute("aria-pressed", "false"));
    await expectOrder(order, ["状態", "期日", "件名"]);
    await expect(args.onReorder, "置いたときに 1 回呼ばれる").toHaveBeenCalledTimes(1);
    await expect(args.onReorder, "新しい並びの id が渡る").toHaveBeenCalledWith(["b", "c", "a"]);
  },
};

const grabAndMove: Story["play"] = async ({ canvasElement }) => {
  const { handle, order, status } = setup(canvasElement);

  handle("件名").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await expectOrder(order, ["状態", "件名", "期日"]);
  await expect(handle("件名"), "つかんでいる間").toHaveAttribute("aria-pressed", "true");
  await expect(status, "動かした項目と位置を知らせる").toHaveTextContent("件名、2 番目");
};

export const Grabbed: Story = {
  name: "つかんでいる間",
  play: grabAndMove,
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const { order } = setup(canvasElement);
    await expect(order(), "はじめの並びは items の順").toEqual(["件名", "状態", "期日"]);
  },
};

export const DarkGrabbed: Story = {
  name: "暗い表示（つかんでいる間）",
  globals: { theme: "dark" },
  play: grabAndMove,
};
