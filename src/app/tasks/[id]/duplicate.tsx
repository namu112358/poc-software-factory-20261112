"use client";
import { Button } from "@ds/components/button/button";
// 「複製する」ボタン。複製できたら、新しいタスクの詳細画面に移る。
import { useRouter } from "next/navigation";
import { useState } from "react";

export function DuplicateButton({ taskId }: { taskId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    setError(undefined);
    try {
      const res = await fetch(`/api/tasks/${taskId}/duplicate`, { method: "POST" });
      if (!res.ok) {
        // 担当者のログインが停止されているときなどは、API の理由（details）を添える（#522）
        const data = (await res.json().catch(() => null)) as { details?: unknown } | null;
        const details = Array.isArray(data?.details)
          ? data.details.filter((d) => typeof d === "string").join(" ")
          : "";
        setError(
          details ? `タスクを複製できませんでした。${details}` : "タスクを複製できませんでした。",
        );
        return;
      }
      const data = (await res.json()) as { task: { id: number } };
      router.push(`/tasks/${data.task.id}`);
    } catch {
      setError("タスクを複製できませんでした。");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={onClick} disabled={pending}>
        複製する
      </Button>
      {/* 並んだボタンの中に出すので、段落（<p>）ではなく行の中の要素にする。 */}
      {error && (
        <span role="alert" className="text-err">
          {error}
        </span>
      )}
    </>
  );
}
