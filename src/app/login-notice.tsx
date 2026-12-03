"use client";
import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
// ほかの端末で新しくログインがあったときの知らせ（#478）。「確かめた」を押すか、ログイン中の端末の画面を開くと消える。
// ログイン中の端末の画面では、開いた時点で確かめた扱いになるので出さない。
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { acknowledgeLoginNotice } from "@/lib/login-notice-ack";

const SESSIONS_PATH = "/settings/sessions";

export function LoginNoticeBanner({ throughId, lines }: { throughId: number; lines: string[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  if (hidden || pathname === SESSIONS_PATH) return null;

  async function onClick() {
    setError(undefined);
    setPending(true);
    const result = await acknowledgeLoginNotice(throughId, {
      fetch: (url, init) => fetch(url, init),
    });
    setPending(false);
    if (result.status === "error") {
      setError(result.message);
      return;
    }
    setHidden(true);
    router.refresh();
  }

  return (
    // 注意の知らせ（role="status"）。誤りではないので、すぐ読み上げる role="alert" にはしない。
    <Alert variant="warn" data-testid="login-notice" className="mb-4">
      {lines.map((line) => (
        <p key={line} className="mt-0 mb-1">
          {line}
        </p>
      ))}
      <p className="mt-1 mb-0 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>身に覚えが無ければ、その端末を切り、パスワードを変えてください。</span>
        <a href={SESSIONS_PATH}>ログイン中の端末を見る</a>
        <Button size="sm" onClick={onClick} disabled={pending} data-testid="login-notice-ack">
          確かめた
        </Button>
        {error && (
          <span role="alert" className="text-err">
            {error}
          </span>
        )}
      </p>
    </Alert>
  );
}
