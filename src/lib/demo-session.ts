// デモ用の署名つきセッション（DB を持たずに Vercel などで動かすため）。
// Vercel では画面・API ごとに別のサーバーが動き、メモリ上の DB はサーバーごとに別になる。
// そのままでは、ログインしたサーバーにしかセッションが無く、ほかの画面ではログインしていない扱いになる。
// 環境変数 DEMO_SESSION_SECRET があるときは、セッションのトークンに「だれの・いつまでの」セッションかと署名を入れ、
// セッションを知らないサーバーでも、署名が正しければセッションを作り直せるようにする（auth.ts の restoreDemoSession）。
// DEMO_SESSION_SECRET が無いときは、今までどおりランダムなトークンを使い、作り直しもしない。
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const PREFIX = "d1";

/** デモ用の署名の鍵。無ければ undefined（デモ用の署名を使わない）。 */
export function demoSessionSecret(): string | undefined {
  return process.env.DEMO_SESSION_SECRET || undefined;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** 利用者の ID と有効期限（ミリ秒）と署名を入れたトークンを作る。 */
export function signDemoToken(userId: string, expiresAtMs: number, secret: string): string {
  const payload = [
    PREFIX,
    Buffer.from(userId).toString("base64url"),
    String(expiresAtMs),
    randomBytes(16).toString("hex"),
  ].join(".");
  return `${payload}.${sign(payload, secret)}`;
}

/** 署名が正しく、期限が切れていなければ、トークンに入っている利用者の ID と有効期限を返す。 */
export function verifyDemoToken(
  token: string,
  secret: string,
  now: Date = new Date(),
): { userId: string; expiresAtMs: number } | undefined {
  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== PREFIX) return undefined;
  const payload = parts.slice(0, 4).join(".");
  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(parts[4]);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return undefined;
  const expiresAtMs = Number(parts[2]);
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= now.getTime()) return undefined;
  const userId = Buffer.from(parts[1], "base64url").toString();
  if (!userId) return undefined;
  return { userId, expiresAtMs };
}

/** 新しいセッションのトークン。鍵があれば署名つき、無ければランダム。 */
export function newSessionToken(
  userId: string,
  expiresAtMs: number,
  secret: string | undefined = demoSessionSecret(),
): string {
  return secret ? signDemoToken(userId, expiresAtMs, secret) : randomBytes(32).toString("hex");
}
