import { Alert } from "@ds/components/alert/alert";
import { Button } from "@ds/components/button/button";
import type { ReactNode } from "react";

import { formatFailedLoginNotice, formatLockNotice, formatPreviousLogin } from "@/lib/auth";
import { formatLoginNotice, type LoginNotice } from "@/lib/login-notices";
import { HEADER_NAV_LINKS } from "@/lib/nav";
import { APP_TITLE } from "@/lib/page-title";
import {
  getCurrentFailedLoginsBefore,
  getCurrentLockNotice,
  getCurrentLoginNotice,
  getCurrentPreviousLogin,
  getCurrentUser,
} from "@/lib/session";
import { TOUCH_CSS } from "@/lib/touch-css";
import { getUserRole, USER_ROLE_LABELS, type User, type UserRole } from "@/lib/users";

import { LoginNoticeBanner } from "./login-notice";

import "./design-system.css";

export const metadata = { title: `PoC ${APP_TITLE}` };

// 「本文へ移動」は、フォーカスが当たったときだけ見せる。
const SKIP_LINK_CSS = `.skip-link{position:absolute;left:-9999px;top:0}.skip-link:focus{position:static;display:inline-block;margin-bottom:8px}`;

/** ログイン中の人のヘッダーと知らせに出す内容 */
type SignedInView = {
  user: User;
  role: UserRole | undefined;
  previousLogin: string | null | undefined;
  failedLoginNotice: string | undefined;
  lockNotice: string | undefined;
  loginNotice: LoginNotice | null | undefined;
};

/** ログイン中の人について、ヘッダーと知らせに出す内容を集める */
async function loadSignedInView(user: User): Promise<SignedInView> {
  const previousLogin = await getCurrentPreviousLogin();
  const failedLoginNotice = formatFailedLoginNotice(await getCurrentFailedLoginsBefore());
  const lockNotice = formatLockNotice(await getCurrentLockNotice());
  const loginNotice = await getCurrentLoginNotice();
  return {
    user,
    role: getUserRole(user.id),
    previousLogin,
    failedLoginNotice,
    lockNotice,
    loginNotice,
  };
}

/** ヘッダー。メインメニュー・ログイン中の人・前回のログイン・ログアウトのボタン */
function SiteHeader({ user, role, previousLogin }: SignedInView) {
  return (
    <header
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "8px 12px",
        alignItems: "center",
        marginBottom: 16,
      }}
    >
      <nav aria-label="メインメニュー" style={{ display: "contents" }}>
        {HEADER_NAV_LINKS.map((link) => (
          <a key={link.href} href={link.href} style={{ whiteSpace: "nowrap" }}>
            {link.label}
          </a>
        ))}
      </nav>
      <span data-testid="header-user">
        {user.name}（{user.id}）
      </span>
      {role && <span data-testid="header-role">役割: {USER_ROLE_LABELS[role]}</span>}
      <span data-testid="previous-login">{formatPreviousLogin(previousLogin ?? null)}</span>
      <form method="post" action="/api/logout">
        <Button type="submit" size="sm">
          ログアウト
        </Button>
      </form>
      <form method="post" action="/api/logout-all">
        <Button type="submit" size="sm">
          すべての端末からログアウト
        </Button>
      </form>
    </header>
  );
}

/** ログインについての知らせ（失敗したログイン・ロック・留守の間のログイン） */
function LoginAlerts({ failedLoginNotice, lockNotice, loginNotice }: SignedInView) {
  return (
    <>
      {failedLoginNotice && (
        <Alert variant="warn" data-testid="failed-login-notice" className="mb-4">
          {failedLoginNotice}
        </Alert>
      )}
      {lockNotice && (
        <Alert variant="warn" data-testid="lock-notice" className="mb-4">
          {lockNotice}
        </Alert>
      )}
      {loginNotice && (
        <LoginNoticeBanner
          throughId={loginNotice.throughId}
          lines={formatLoginNotice(loginNotice)}
        />
      )}
    </>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const signedIn = user ? await loadSignedInView(user) : undefined;
  return (
    // 明るい表示と暗い表示は、OS の設定に合わせて切り替わる（デザインシステムのトークン。src/app/design-system.css で画面の地と文字にも当てる）。
    <html lang="ja">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 24 }}>
        <style>{TOUCH_CSS}</style>
        {signedIn && (
          <>
            <style>{SKIP_LINK_CSS}</style>
            <a className="skip-link" href="#main-content">
              本文へ移動
            </a>
            <SiteHeader {...signedIn} />
            <LoginAlerts {...signedIn} />
          </>
        )}
        {children}
      </body>
    </html>
  );
}
