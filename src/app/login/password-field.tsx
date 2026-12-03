"use client";

import { Input } from "@ds/components/input/input";
import { useState } from "react";

import { CAPS_LOCK_MESSAGE, isCapsLockOn } from "@/lib/caps-lock";

export function PasswordField() {
  const [capsLock, setCapsLock] = useState(false);
  return (
    <div>
      <Input
        label="パスワード"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        onKeyDown={(e) => setCapsLock(isCapsLockOn(e))}
        onKeyUp={(e) => setCapsLock(isCapsLockOn(e))}
        onBlur={() => setCapsLock(false)}
      />
      {/* 読み上げを確実にするため、<output>（role="status" と同じ）は最初から置き、中の文言だけを切り替える。 */}
      <output className="text-xs text-warn">
        {capsLock && <span data-testid="caps-lock-warning">{CAPS_LOCK_MESSAGE}</span>}
      </output>
    </div>
  );
}
