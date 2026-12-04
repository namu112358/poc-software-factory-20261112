import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { SortableList } from "./sortable-list";

// PoC: エージェントに作らせた SortableList に、どの成果物にも同じものを当てる、受入条件の確かめ。
// 成果物を見る前に書いた。部品の作りには寄らず、役割と名前だけで探す。作ったエージェントには見せていない。
const items = [
  { id: "a", label: "件名" },
  { id: "b", label: "状態" },
  { id: "c", label: "期日" },
];

const meta = {
  title: "共通の確かめ/SortableList",
  component: SortableList,
  args: { label: "表示する列", items, onReorder: fn() },
} satisfies Meta<typeof SortableList>;

export default meta;
type Story = StoryObj<typeof meta>;

type Canvas = ReturnType<typeof within>;
const handle = (canvas: Canvas, label: string) =>
  canvas.getByRole("button", { name: `${label} を並べ替える` });
/** 画面の並び（つまみの名前から読む）。 */
const order = (canvas: Canvas) =>
  within(canvas.getByRole("list", { name: "表示する列" }))
    .getAllByRole("button", { name: /を並べ替える$/ })
    .map((b) =>
      (b.getAttribute("aria-label") ?? b.textContent ?? "").replace(/\s*を並べ替える$/, "").trim(),
    );
const names = (canvas: Canvas) =>
  within(canvas.getByRole("list", { name: "表示する列" }))
    .getAllByRole("listitem")
    .map((li) => ["件名", "状態", "期日"].find((l) => li.textContent?.includes(l)) ?? "?");

export const S1Structure: Story = {
  name: "1 一覧・項目・つまみ",
  play: async ({ canvas }) => {
    await expect(names(canvas)).toEqual(["件名", "状態", "期日"]);
    for (const label of ["件名", "状態", "期日"]) {
      await expect(handle(canvas, label)).toHaveAttribute("aria-pressed", "false");
    }
    await expect(canvas.getByRole("status")).toBeInTheDocument();
  },
};

export const S2NotGrabbed: Story = {
  name: "2 つかんでいないとき",
  play: async ({ canvas, args }) => {
    await userEvent.tab();
    await expect(handle(canvas, "件名")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowUp}{ArrowDown}");
    await expect(names(canvas), "つかんでいなければ、矢印では並びが変わらない").toEqual([
      "件名",
      "状態",
      "期日",
    ]);
    await expect(handle(canvas, "件名"), "矢印でフォーカスも動かない").toHaveFocus();
    await userEvent.tab();
    await expect(handle(canvas, "状態"), "Tab で次のつまみへ").toHaveFocus();
    await expect(args.onReorder).not.toHaveBeenCalled();
  },
};

export const S3Move: Story = {
  name: "3 Space でつかんで、動かして、置く",
  play: async ({ canvas, args }) => {
    handle(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(handle(canvas, "状態")).toHaveAttribute("aria-pressed", "true"));
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(names(canvas)).toEqual(["件名", "期日", "状態"]));
    await expect(order(canvas)).toEqual(["件名", "期日", "状態"]);
    await waitFor(() =>
      expect(handle(canvas, "状態"), "動かした後も、フォーカスはそのつまみにある").toHaveFocus(),
    );
    await expect(args.onReorder, "置くまでは呼ばれない").not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(args.onReorder).toHaveBeenCalledTimes(1));
    await expect(args.onReorder.mock.calls[0][0]).toEqual(["a", "c", "b"]);
    await expect(handle(canvas, "状態")).toHaveAttribute("aria-pressed", "false");
    await expect(handle(canvas, "状態")).toHaveFocus();
  },
};

export const S4Enter: Story = {
  name: "4 Enter でつかんで、上へ動かして、置く",
  play: async ({ canvas, args }) => {
    handle(canvas, "期日").focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(handle(canvas, "期日")).toHaveAttribute("aria-pressed", "true"));
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(names(canvas)).toEqual(["期日", "件名", "状態"]));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onReorder).toHaveBeenCalledTimes(1));
    await expect(args.onReorder.mock.calls[0][0]).toEqual(["c", "a", "b"]);
    await expect(handle(canvas, "期日")).toHaveAttribute("aria-pressed", "false");
  },
};

export const S5Cancel: Story = {
  name: "5 Esc でやめる",
  play: async ({ canvas, args }) => {
    handle(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(names(canvas)).toEqual(["状態", "件名", "期日"]));
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(names(canvas), "もとの並びに戻る").toEqual(["件名", "状態", "期日"]),
    );
    await expect(args.onReorder).not.toHaveBeenCalled();
    await expect(handle(canvas, "件名")).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(handle(canvas, "件名")).toHaveFocus());
  },
};

export const S6Edge: Story = {
  name: "6 端では動かない",
  play: async ({ canvas, args }) => {
    handle(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowUp}");
    await expect(names(canvas)).toEqual(["件名", "状態", "期日"]);
    await userEvent.keyboard(" ");
    await expect(handle(canvas, "件名")).toHaveAttribute("aria-pressed", "false");
    await expect(args.onReorder, "並びが変わっていなければ、呼ばれない").not.toHaveBeenCalled();
  },
};

export const S7Status: Story = {
  name: "7 読み上げへの知らせ",
  play: async ({ canvas }) => {
    handle(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("状態"));
    await expect(canvas.getByRole("status")).toHaveTextContent("3 番目");
  },
};

export const S5Blur: Story = {
  name: "フォーカスが外れたら、やめる",
  play: async ({ canvas, args }) => {
    handle(canvas, "件名").focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(names(canvas)).toEqual(["状態", "件名", "期日"]));
    await userEvent.tab();
    await waitFor(() =>
      expect(names(canvas), "もとの並びに戻る").toEqual(["件名", "状態", "期日"]),
    );
    await expect(args.onReorder).not.toHaveBeenCalled();
  },
};

export const S8DarkGrabbed: Story = {
  name: "8 暗い表示・つかんでいる間（axe）",
  globals: { theme: "dark" },
  play: async ({ canvas }) => {
    handle(canvas, "状態").focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(handle(canvas, "状態")).toHaveAttribute("aria-pressed", "true"));
  },
};

export const S8Light: Story = {
  name: "8 明るい表示（axe）",
};
