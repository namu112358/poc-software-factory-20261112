import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Button } from "../button/button";
import { Feed, FeedActions, FeedAuthor, FeedBody, FeedItem, FeedMeta } from "./feed";

/**
 * Feed は、出来事（コメント・変更の履歴）を時間の順に並べる一覧。
 * play では、読み上げから見た構造（一覧の名前・件数・操作のボタン）だけを確かめる。
 * axe は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "部品/Feed",
  component: Feed,
} satisfies Meta<typeof Feed>;

export default meta;
type Story = StoryObj<typeof meta>;

const comments = [
  { author: "見本の人 A", at: "2026/11/01 10:00", body: "最初のコメント。" },
  {
    author: "見本の人 B",
    at: "2026/11/02 15:30",
    body: "2 行目のある\nコメント。改行はそのまま出る。",
  },
];

/** コメント。だれが・いつ・本文・操作（編集・削除）を 1 件ずつ並べる。 */
export const Comments: Story = {
  name: "コメント",
  render: () => (
    <Feed aria-label="見本のコメント">
      {comments.map((c) => (
        <FeedItem key={c.at}>
          <FeedMeta>
            <FeedAuthor>{c.author}</FeedAuthor>
            <time>{c.at}</time>
          </FeedMeta>
          <FeedBody>{c.body}</FeedBody>
          <FeedActions>
            <Button size="sm" variant="quiet">
              編集
            </Button>
            <Button size="sm" variant="quiet">
              削除
            </Button>
          </FeedActions>
        </FeedItem>
      ))}
    </Feed>
  ),
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "見本のコメント" });
    const items = within(list).getAllByRole("listitem");
    await expect(items).toHaveLength(2);
    await expect(within(items[1]).getByText(/改行はそのまま出る/)).toBeVisible();
    await expect(within(items[0]).getAllByRole("button")).toHaveLength(2);
  },
};

/** 変更の履歴。本文だけの短い出来事を、起きた順（`as="ol"`）に並べる。 */
export const History: Story = {
  name: "変更の履歴",
  render: () => (
    <Feed as="ol" aria-label="見本の履歴">
      <FeedItem>
        <FeedMeta>
          <time>2026/11/01 09:00</time>
        </FeedMeta>
        <FeedBody>担当を「見本の人 A」から「見本の人 B」に変えた</FeedBody>
      </FeedItem>
      <FeedItem>
        <FeedMeta>
          <time>2026/11/03 18:20</time>
        </FeedMeta>
        <FeedBody>担当を「見本の人 B」から「見本の人 A」に戻した</FeedBody>
      </FeedItem>
    </Feed>
  ),
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "見本の履歴" });
    await expect(list.tagName).toBe("OL");
    await expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  },
};

/** 暗い表示。文字と背景のコントラストを axe で確かめるために置く。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  render: () => (
    <Feed aria-label="暗い表示のコメント">
      {comments.map((c) => (
        <FeedItem key={c.at}>
          <FeedMeta>
            <FeedAuthor>{c.author}</FeedAuthor>
            <time>{c.at}</time>
          </FeedMeta>
          <FeedBody>{c.body}</FeedBody>
        </FeedItem>
      ))}
    </Feed>
  ),
};
