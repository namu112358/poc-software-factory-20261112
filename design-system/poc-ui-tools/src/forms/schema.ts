import { z } from "zod";

// フォームの比べ（React Hook Form と TanStack Form）で、両方が同じものを使う検証。
// 依頼の前に書き、どちらのフォームを作るエージェントにも同じファイルを渡す。

export const lineSchema = z.object({
  name: z.string().trim().min(1, "品名を入力してください"),
  quantity: z
    .number({ error: "数量を入力してください" })
    .int("数量は整数で入力してください")
    .min(1, "数量は 1 以上で入力してください"),
  unitPrice: z
    .number({ error: "単価を入力してください" })
    .int("単価は整数で入力してください")
    .min(0, "単価は 0 以上で入力してください"),
});

/** 明細の合計（数量 × 単価 の和）。数でない行は 0 として数える。 */
export function totalOf(lines: readonly { quantity: number; unitPrice: number }[]): number {
  return lines.reduce((sum, line) => {
    const amount = line.quantity * line.unitPrice;
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
}

export const orderSchema = z
  .object({
    title: z.string().trim().min(1, "件名を入力してください"),
    /** 予算（円）。入れないときは null。 */
    budget: z
      .number({ error: "予算は数で入力してください" })
      .int("予算は整数で入力してください")
      .min(0, "予算は 0 以上で入力してください")
      .nullable(),
    lines: z.array(lineSchema).min(1, "明細を 1 行以上入れてください"),
  })
  .refine((order) => order.budget === null || totalOf(order.lines) <= order.budget, {
    path: ["budget"],
    message: "合計が予算を超えています",
  });

export type OrderLine = z.infer<typeof lineSchema>;
export type Order = z.infer<typeof orderSchema>;

/** サーバーの検証の結果。errors の鍵は、項目の道（例: "title"・"lines.0.name"）か、フォーム全体の "form"。 */
export type SubmitResult = { ok: true } | { ok: false; errors: Record<string, string> };
