import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { useState, type ReactNode } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { taskRows } from "./fixtures";
import { TaskList, type TaskRow } from "./task-list";

/**
 * Storybook にはルーターが無いので、nuqs のテスト用のアダプターで包む。
 * URL はメモリの中に持ち（hasMemory）、Storybook の枠の location には触らない。
 * アダプターが URL を書き換えるたびに、その中身を画面の上に出す（play は、これを読んで確かめる）。
 */
function UrlFrame({ search, children }: { search: string; children: ReactNode }) {
  const [current, setCurrent] = useState(search);
  return (
    <NuqsTestingAdapter
      searchParams={search}
      hasMemory
      onUrlUpdate={(event) => setCurrent(event.queryString)}
    >
      <p className="mb-4 text-sm">
        URL の条件: <code data-testid="url">{current === "" ? "?" : current}</code>
      </p>
      {children}
    </NuqsTestingAdapter>
  );
}

const withUrl: Decorator = (Story, context) => {
  const search: unknown = context.parameters.search;
  return (
    <UrlFrame search={typeof search === "string" ? search : ""}>
      <Story />
    </UrlFrame>
  );
};

const meta = {
  title: "一覧/TanStack Table と nuqs",
  component: TaskList,
  decorators: [withUrl],
  args: { rows: taskRows },
} satisfies Meta<typeof TaskList>;
export default meta;
type Story = StoryObj<typeof meta>;

type Canvas = ReturnType<typeof within>;

const PAGE_SIZE = 10;
const total = taskRows.length;
const totalPages = Math.ceil(total / PAGE_SIZE);
const firstPage = taskRows.slice(0, PAGE_SIZE);
const doing = taskRows.filter((row) => row.status === "doing");
const titlesOf = (rows: TaskRow[]) => rows.map((row) => row.title);

/** アダプターが最後に書いた URL の条件。 */
function urlOf(canvas: Canvas) {
  return new URLSearchParams(canvas.getByTestId("url").textContent);
}

/** 表の本体の行の、件名の列。 */
function shownTitles(canvas: Canvas) {
  const rows = canvas.getAllByRole("row").slice(1);
  return rows.map((row: HTMLElement) => within(row).getAllByRole("cell").at(0)?.textContent);
}

/** 「1 / 3 ページ（全 25 件）」の形の文言が出るのを待つ。 */
async function expectPage(canvas: Canvas, page: number, pages: number, count: number) {
  const text = `${page} / ${pages} ページ（全 ${count} 件）`;
  await expect(await canvas.findByText(text), `「${text}」と出る`).toBeVisible();
}

function sortButton(canvas: Canvas, name: string) {
  const header = canvas.getByRole("columnheader", { name });
  return { header, button: within(header).getByRole("button", { name }) };
}

async function chooseStatus(canvasElement: HTMLElement, name: string) {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(within(canvasElement).getByRole("combobox", { name: "状態" }));
  await userEvent.click(await body.findByRole("option", { name }));
}

const expectNoCondition: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await expect(shownTitles(canvas), "10 行が、見本の順で出る").toEqual(titlesOf(firstPage));
  await expectPage(canvas, 1, totalPages, total);
  await expect(canvas.getByRole("combobox", { name: "状態" })).toHaveTextContent("すべて");
  for (const header of canvas.getAllByRole("columnheader")) {
    await expect(header, "どの列も並べ替えていない").not.toHaveAttribute("aria-sort");
  }
  await expect(canvas.getByRole("button", { name: "前へ" }), "「前へ」は押せない").toBeDisabled();
  await expect(canvas.getByRole("button", { name: "次へ" }), "「次へ」は押せる").toBeEnabled();
};

export const Default: Story = {
  name: "はじめ",
  play: async (context) => {
    await expectNoCondition(context);
    await expect(urlOf(within(context.canvasElement)).toString(), "URL に条件が無い").toBe("");
  },
};

export const FilterByTitle: Story = {
  name: "件名で絞り込む",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const matched = taskRows.filter((row) => row.title.includes("資料"));
    const search = canvas.getByRole("searchbox", { name: "件名で絞る" });

    await userEvent.type(search, "資料");
    await expectPage(canvas, 1, 1, matched.length);
    await expect(shownTitles(canvas), "件名に「資料」を含む行だけ").toEqual(titlesOf(matched));
    await waitFor(() => expect(urlOf(canvas).get("q"), "URL に q が入る").toBe("資料"));

    await userEvent.clear(search);
    await expectPage(canvas, 1, totalPages, total);
    await waitFor(() => expect(urlOf(canvas).has("q"), "空にすると q が消える").toBe(false));
  },
};

export const FilterByStatus: Story = {
  name: "状態で絞り込む",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await chooseStatus(canvasElement, "進行中");
    await expectPage(canvas, 1, Math.ceil(doing.length / PAGE_SIZE), doing.length);
    await expect(shownTitles(canvas), "進行中の行だけ").toEqual(
      titlesOf(doing.slice(0, PAGE_SIZE)),
    );
    for (const row of canvas.getAllByRole("row").slice(1)) {
      await expect(within(row).getAllByRole("cell").at(1)).toHaveTextContent("進行中");
    }
    await waitFor(() => expect(urlOf(canvas).get("status"), "URL に status").toBe("doing"));

    await chooseStatus(canvasElement, "すべて");
    await expectPage(canvas, 1, totalPages, total);
    await waitFor(() => expect(urlOf(canvas).has("status"), "status が消える").toBe(false));
  },
};

export const Sorting: Story = {
  name: "並べ替える",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const byDue = taskRows.toSorted((a, b) => a.due.localeCompare(b.due));
    const { header, button } = sortButton(canvas, "期日");

    await userEvent.click(button);
    await waitFor(() => expect(header, "1 回目は昇順").toHaveAttribute("aria-sort", "ascending"));
    await expect(shownTitles(canvas), "期日の早い順").toEqual(titlesOf(byDue).slice(0, PAGE_SIZE));
    await waitFor(() => expect(urlOf(canvas).get("sort")).toBe("due.asc"));

    await userEvent.click(button);
    await waitFor(() => expect(header, "2 回目は降順").toHaveAttribute("aria-sort", "descending"));
    await expect(shownTitles(canvas), "期日の遅い順").toEqual(
      titlesOf(byDue.toReversed()).slice(0, PAGE_SIZE),
    );
    await waitFor(() => expect(urlOf(canvas).get("sort")).toBe("due.desc"));

    await userEvent.click(button);
    await waitFor(() => expect(header, "3 回目は、なし").not.toHaveAttribute("aria-sort"));
    await expect(shownTitles(canvas), "見本の順に戻る").toEqual(titlesOf(firstPage));
    await waitFor(() => expect(urlOf(canvas).has("sort"), "sort が消える").toBe(false));

    // 状態の列は、文字の順ではなく、未着手 → 進行中 → 完了 の順に並ぶ。
    const status = sortButton(canvas, "状態");
    const todo = taskRows.filter((row) => row.status === "todo");
    await userEvent.click(status.button);
    await waitFor(() => expect(status.header).toHaveAttribute("aria-sort", "ascending"));
    await expect(shownTitles(canvas), "未着手の行が先").toEqual(
      titlesOf([...todo, ...doing]).slice(0, PAGE_SIZE),
    );
    await waitFor(() => expect(urlOf(canvas).get("sort")).toBe("status.asc"));
  },
};

export const Paging: Story = {
  name: "ページを送る",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const next = canvas.getByRole("button", { name: "次へ" });
    const previous = canvas.getByRole("button", { name: "前へ" });

    await userEvent.click(next);
    await expectPage(canvas, 2, totalPages, total);
    await expect(shownTitles(canvas), "2 ページ目の行").toEqual(
      titlesOf(taskRows.slice(PAGE_SIZE, PAGE_SIZE * 2)),
    );
    await waitFor(() => expect(urlOf(canvas).get("page"), "URL の page が 2").toBe("2"));

    await userEvent.click(next);
    await expectPage(canvas, 3, totalPages, total);
    await expect(shownTitles(canvas), "残りの行").toEqual(titlesOf(taskRows.slice(PAGE_SIZE * 2)));
    await expect(next, "最後のページで「次へ」は押せない").toBeDisabled();
    await waitFor(() => expect(urlOf(canvas).get("page")).toBe("3"));

    await userEvent.click(previous);
    await userEvent.click(previous);
    await expectPage(canvas, 1, totalPages, total);
    await waitFor(() => expect(urlOf(canvas).has("page"), "1 ページ目では出さない").toBe(false));

    // 並べ替えを変えると、1 ページ目に戻る。
    await userEvent.click(next);
    await expectPage(canvas, 2, totalPages, total);
    await userEvent.click(sortButton(canvas, "件名").button);
    await expectPage(canvas, 1, totalPages, total);
    await waitFor(() => expect(urlOf(canvas).toString()).toBe("sort=title.asc"));

    // 絞り込みを変えても、1 ページ目に戻る。
    await userEvent.click(next);
    await expectPage(canvas, 2, totalPages, total);
    await chooseStatus(canvasElement, "進行中");
    await expectPage(canvas, 1, 2, doing.length);
    await waitFor(() => expect(urlOf(canvas).has("page"), "page が消える").toBe(false));
    await expect(urlOf(canvas).get("status")).toBe("doing");
  },
};

export const FromUrl: Story = {
  name: "URL から開く",
  parameters: { search: "?status=doing&sort=due.desc&page=2" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sorted = doing.toSorted((a, b) => b.due.localeCompare(a.due));

    await expectPage(canvas, 2, 2, doing.length);
    await expect(shownTitles(canvas), "進行中を期日の遅い順に並べた 2 ページ目").toEqual(
      titlesOf(sorted.slice(PAGE_SIZE)),
    );
    await expect(canvas.getByRole("combobox", { name: "状態" })).toHaveTextContent("進行中");
    await expect(sortButton(canvas, "期日").header).toHaveAttribute("aria-sort", "descending");
    await expect(canvas.getByRole("button", { name: "次へ" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "前へ" })).toBeEnabled();
  },
};

export const InvalidUrl: Story = {
  name: "URL の値が正しくない",
  parameters: { search: "?status=xxx&sort=foo.up&page=abc" },
  play: expectNoCondition,
};

export const InvalidPageZero: Story = {
  name: "URL の値が正しくない（向きだけ違う並べ替え・page=0）",
  parameters: { search: "?sort=due.up&page=0" },
  play: expectNoCondition,
};

export const PageOutOfRange: Story = {
  name: "URL のページが最後より後ろ",
  parameters: { search: "?page=99" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectPage(canvas, totalPages, totalPages, total);
    await expect(shownTitles(canvas)).toEqual(titlesOf(taskRows.slice(PAGE_SIZE * 2)));
    await waitFor(() => expect(urlOf(canvas).get("page")).toBe(String(totalPages)));
  },
};

export const NoMatch: Story = {
  name: "当てはまる行が無い",
  parameters: { search: "?q=該当なし" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("searchbox", { name: "件名で絞る" })).toHaveValue("該当なし");
    await expect(canvas.getByText("当てはまるタスクがありません")).toBeVisible();
    await expectPage(canvas, 1, 1, 0);
    await expect(canvas.getByRole("button", { name: "前へ" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "次へ" })).toBeDisabled();
  },
};

export const Keyboard: Story = {
  name: "キーボードだけで操作する",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const matched = taskRows.filter((row) => row.title.includes("する"));

    // 絞り込み（件名）
    await userEvent.tab();
    await expect(canvas.getByRole("searchbox", { name: "件名で絞る" })).toHaveFocus();
    await userEvent.keyboard("する");
    await waitFor(() => expect(urlOf(canvas).get("q")).toBe("する"));

    // 絞り込み（状態）: Enter で開き、矢印で選び、Enter で決める。もう一度開いて、元に戻す。
    await userEvent.tab();
    const status = canvas.getByRole("combobox", { name: "状態" });
    await expect(status).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await body.findByRole("option", { name: "未着手" });
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(urlOf(canvas).get("status")).toBe("todo"));
    await waitFor(() => expect(status, "閉じると、フォーカスが欄に戻る").toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await body.findByRole("option", { name: "すべて" });
    await userEvent.keyboard("{ArrowUp}{Enter}");
    await waitFor(() => expect(urlOf(canvas).has("status")).toBe(false));
    await waitFor(() => expect(status).toHaveFocus());

    // 並べ替え: 見出しのボタンに Tab で移り、Enter と Space で押す。
    const title = sortButton(canvas, "件名");
    await userEvent.tab();
    await expect(title.button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(title.header).toHaveAttribute("aria-sort", "ascending"));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(title.header).toHaveAttribute("aria-sort", "descending"));
    await expect(title.button, "押した後も、フォーカスが残る").toHaveFocus();

    // ページ送り: 見出しの残りの 3 つを過ぎ、押せない「前へ」は飛ばされて、「次へ」に移る。
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "次へ" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expectPage(canvas, 2, Math.ceil(matched.length / PAGE_SIZE), matched.length);
    await waitFor(() => expect(urlOf(canvas).get("page")).toBe("2"));
    await expect(urlOf(canvas).get("q")).toBe("する");
    await expect(urlOf(canvas).get("sort")).toBe("title.desc");
  },
};

export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  parameters: { search: "?status=doing&sort=due.asc" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectPage(canvas, 1, 2, doing.length);
    await expect(sortButton(canvas, "期日").header).toHaveAttribute("aria-sort", "ascending");
  },
};

export const DarkNoMatch: Story = {
  name: "暗い表示（当てはまる行が無い）",
  globals: { theme: "dark" },
  parameters: { search: "?q=該当なし" },
  play: NoMatch.play,
};
