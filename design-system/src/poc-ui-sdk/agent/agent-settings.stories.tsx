import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, fn, waitFor } from "storybook/test";

import { AgentSettings } from "./agent-settings";

// 口は、ファイルに 1 つだけ作る（消す方法が無いため）。人の許しは、Story ごとに切り替える。
let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

declare global {
  interface Window {
    /** 外の道具（ブラウザを動かすスクリプトなど）から口を呼ぶための出口。PoC の測りに使う。 */
    agent?: typeof agent;
  }
}

/**
 * PoC: エージェントが画面を操作する口（`@ui-sdk/react/agent`）の確かめ。
 * 画面を押す代わりに、部品の名前で状態を読み、操作を呼べるかを見る。
 */
const meta = {
  title: "PoC（UI SDK）/エージェントの口",
  component: AgentSettings,
  args: { onReset: fn(), onNotifyChange: fn() },
  beforeEach: () => {
    approve = false;
    window.agent = agent;
  },
} satisfies Meta<typeof AgentSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

const onPage = () => agent.snapshot().filter((entry) => !entry.offPage);

/** 設定の画面。人は、いつものとおりに押して使える。 */
export const Default: Story = { name: "ふつう" };

/** 口は、UI SDK で作った部品だけを、読み上げの名前で一覧にする。いまの部品（Base UI・素の要素）は出てこない。 */
export const Snapshot: Story = {
  name: "画面を読む",
  play: async ({ canvas }) => {
    await canvas.findByRole("tab", { name: "基本" });
    const labels = onPage().map((entry) => entry.label);

    await expect(labels, "UI SDK の入力欄が、名前で見つかる").toContain("プロジェクト名");
    await expect(labels, "タブが、列の名前で見つかる").toContain("設定の種類");
    await expect(
      onPage().some((entry) => entry.component === "alert-dialog"),
      "確認のダイアログが見つかる",
    ).toBe(true);

    // UI SDK を使わない部品は、口からは見えない。
    await expect(labels, "素の入力欄は一覧に出ない").not.toContain("表示名");
    await expect(JSON.stringify(onPage()), "UI SDK を使わないボタンは一覧に出ない").not.toContain(
      "保存する",
    );
  },
};

/** 1 回の呼び出しで、入力と、閉じているタブの中の箱の切り替えができる。変更は「エージェントから」と分かる。 */
export const Act: Story = {
  name: "1 回の呼び出しで操作する",
  play: async ({ canvas, args }) => {
    await canvas.findByRole("tab", { name: "基本" });

    const result = await agent.act({
      steps: [
        { ref: "プロジェクト名", action: "setValue", args: ["新しい計画"] },
        { ref: "週のまとめを受け取る", action: "setChecked", args: [true] },
        { ref: "期限の前日に知らせる", action: "setChecked", args: [false] },
      ],
    });
    await expect(result.ok, result.error?.message).toBe(true);

    // 閉じていた「通知」のタブが開き、箱が切り替わっている。
    await expect(canvas.getByRole("tab", { name: "通知" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(canvas.getByRole("checkbox", { name: "週のまとめを受け取る" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: "期限の前日に知らせる" })).not.toBeChecked();
    await expect(args.onNotifyChange).toHaveBeenCalledWith("週のまとめ", true, "agent");
    await expect(args.onNotifyChange).toHaveBeenCalledWith("期限の前日", false, "agent");
  },
};

/** 取り消せない操作は、人が許すまでエージェントには実行できない。断ると、開いたダイアログは閉じる。 */
export const NeedsPerson: Story = {
  name: "取り消せない操作は人に尋ねる",
  play: async ({ canvas, args }) => {
    await canvas.findByRole("tab", { name: "基本" });
    const reset = { steps: [{ ref: "設定を消す", action: "press", args: ["すべて消す"] }] };

    const refused = await agent.act(reset);
    await expect(refused.ok, "人が許していないので、断られる").toBe(false);
    await expect(args.onReset).not.toHaveBeenCalled();
    await waitFor(() => expect(canvas.queryByRole("alertdialog")).toBeNull());

    approve = true;
    const allowed = await agent.act(reset);
    await expect(allowed.ok, allowed.error?.message).toBe(true);
    await expect(args.onReset).toHaveBeenCalledTimes(1);
  },
};
