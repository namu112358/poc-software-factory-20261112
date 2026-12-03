import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import { Input } from "@ds/components/input/input";
import { redirect } from "next/navigation";

import { formatLoginError } from "@/lib/login-error";
import { formatPageTitle } from "@/lib/page-title";
import { getCurrentUser } from "@/lib/session";
import { afterLoginPath, safeNextPath } from "@/lib/session-expired";

import { PasswordField } from "./password-field";

type Props = {
  searchParams: Promise<{
    error?: string | string[];
    minutes?: string | string[];
    next?: string | string[];
  }>;
};

export const metadata = { title: formatPageTitle("ログイン") };

export default async function LoginPage({ searchParams }: Props) {
  const { error, minutes, next } = await searchParams;
  // ログイン済みなら、ログイン画面を見せずに戻り先（無ければタスク一覧）へ移す。
  if (await getCurrentUser()) redirect(afterLoginPath(next));
  // ログインした後の戻り先（#491）。このアプリの中の画面だけを送る。
  const nextPath = safeNextPath(next);
  const message = formatLoginError(error, minutes);
  return (
    <main id="main-content" tabIndex={-1}>
      <h1>ログイン</h1>
      {message && (
        <Alert variant="err" className="mb-4 max-w-80">
          {message}
        </Alert>
      )}
      <form
        method="post"
        action="/api/login"
        aria-label="ログイン"
        className="flex max-w-80 flex-col gap-4"
      >
        {nextPath !== undefined && <input type="hidden" name="next" value={nextPath} />}
        <Input
          label="ユーザー ID"
          name="userId"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <PasswordField />
        <Button type="submit" variant="primary" className="self-start">
          ログイン
        </Button>
      </form>
    </main>
  );
}
