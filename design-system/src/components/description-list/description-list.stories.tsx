import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Badge } from "../badge/badge";
import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from "./description-list";

/**
 * DescriptionList は、1 つのものの項目と値を並べる。
 * play では、読み上げから見た構造（項目の名前と値の組）だけを確かめる。
 * axe は、すべての Story に自動でかかる（.storybook/preview.tsx）。
 */
const meta = {
  title: "部品/DescriptionList",
  component: DescriptionList,
} satisfies Meta<typeof DescriptionList>;

export default meta;
type Story = StoryObj<typeof meta>;

const rows = [
  { term: "状態", details: <Badge variant="ok">完了</Badge> },
  { term: "担当", details: "見本の担当者" },
  { term: "期限", details: "2026-12-24" },
  {
    term: "メモ",
    details: "長い値は折り返す。見本の文章をここに入れて、値の列の中で折り返されることを見る。",
  },
];

function Sample({ label }: { label: string }) {
  return (
    <DescriptionList aria-label={label}>
      {rows.map((row) => (
        <DescriptionItem key={row.term}>
          <DescriptionTerm>{row.term}</DescriptionTerm>
          <DescriptionDetails>{row.details}</DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}

/** ふつう。名前（dt）と値（dd）の組が、項目の数だけ並ぶ。 */
export const Default: Story = {
  name: "ふつう",
  render: () => <Sample label="見本の詳細" />,
  play: async ({ canvas }) => {
    const list = canvas.getByLabelText("見本の詳細");
    await expect(list.tagName).toBe("DL");
    const terms = within(list).getAllByRole("term");
    const details = within(list).getAllByRole("definition");
    await expect(terms).toHaveLength(4);
    await expect(details).toHaveLength(4);
    await expect(terms[2]).toHaveTextContent("期限");
    await expect(details[2]).toHaveTextContent("2026-12-24");
  },
};

/** 暗い表示。文字と背景のコントラストを axe で確かめるために置く。 */
export const Dark: Story = {
  name: "暗い表示",
  globals: { theme: "dark" },
  render: () => <Sample label="暗い表示の詳細" />,
};
