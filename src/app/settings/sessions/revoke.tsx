"use client";
import { Button } from "@ds/components/button/button";
// 「この端末を切る」ボタン。切れたら一覧を読み込み直す。
import { useRouter } from "next/navigation";
import { useState } from "react";

import { revokeDevice } from "@/lib/device-revoke";

export function RevokeDeviceButton({ deviceId }: { deviceId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setError(undefined);
    setPending(true);
    const result = await revokeDevice(deviceId, { fetch: (url, init) => fetch(url, init) });
    setPending(false);
    if (result.status === "error") setError(result.message);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={onClick} disabled={pending} data-testid="revoke-device">
        この端末を切る
      </Button>
      {error && (
        <span role="alert" className="text-err">
          {" "}
          {error}
        </span>
      )}
    </>
  );
}
