import assert from "node:assert/strict";
// デモ用の署名つきセッション: ログインしたのと別のサーバー（別の DB）でも、ログインしたままになる。
import { describe, it } from "node:test";

import { SESSION_TTL_MS, getSessionUser, restoreDemoSession } from "../src/lib/auth.ts";
import { openDb } from "../src/lib/db/index.ts";
import { newSessionToken, signDemoToken, verifyDemoToken } from "../src/lib/demo-session.ts";

const SECRET = "test-secret";
const NOW = new Date("2026-11-30T00:00:00.000Z");
const EXPIRES = NOW.getTime() + SESSION_TTL_MS;

describe("デモ用の署名つきセッション", () => {
  it("ログインしたのと別の DB でも、署名が正しければ同じ利用者としてログインしたままになる", () => {
    const other = openDb();
    const token = signDemoToken("tanaka", EXPIRES, SECRET);
    assert.equal(getSessionUser(token, other, NOW), undefined);
    assert.equal(restoreDemoSession(token, other, NOW, SECRET), true);
    assert.equal(getSessionUser(token, other, NOW)?.id, "tanaka");
  });

  it("すでにある セッションは作り直さない", () => {
    const db = openDb();
    const token = signDemoToken("sato", EXPIRES, SECRET);
    assert.equal(restoreDemoSession(token, db, NOW, SECRET), true);
    assert.equal(restoreDemoSession(token, db, NOW, SECRET), false);
  });

  it("鍵が無ければ作り直さない（今までどおり）", () => {
    const db = openDb();
    const token = signDemoToken("tanaka", EXPIRES, SECRET);
    assert.equal(restoreDemoSession(token, db, NOW, undefined), false);
    assert.equal(getSessionUser(token, db, NOW), undefined);
  });

  it("署名が違う・書き換えた・期限切れのトークンは通さない", () => {
    const db = openDb();
    const token = signDemoToken("sato", EXPIRES, SECRET);
    assert.equal(
      restoreDemoSession(signDemoToken("tanaka", EXPIRES, "other-secret"), db, NOW, SECRET),
      false,
    );
    const parts = token.split(".");
    parts[1] = Buffer.from("tanaka").toString("base64url");
    assert.equal(restoreDemoSession(parts.join("."), db, NOW, SECRET), false);
    assert.equal(restoreDemoSession(token, db, new Date(EXPIRES), SECRET), false);
    assert.equal(verifyDemoToken("not-a-token", SECRET, NOW), undefined);
  });

  it("いない利用者・停止中の利用者のセッションは作り直さない", () => {
    const db = openDb();
    assert.equal(
      restoreDemoSession(signDemoToken("nobody", EXPIRES, SECRET), db, NOW, SECRET),
      false,
    );
    db.prepare("UPDATE users SET suspended_at = ? WHERE id = ?").run(NOW.toISOString(), "suzuki");
    assert.equal(
      restoreDemoSession(signDemoToken("suzuki", EXPIRES, SECRET), db, NOW, SECRET),
      false,
    );
  });

  it("鍵が無いときの新しいトークンは、署名の無いランダムな値", () => {
    const token = newSessionToken("tanaka", EXPIRES, undefined);
    assert.match(token, /^[0-9a-f]{64}$/);
    assert.equal(verifyDemoToken(token, SECRET, NOW), undefined);
    assert.equal(
      verifyDemoToken(newSessionToken("tanaka", EXPIRES, SECRET), SECRET, NOW)?.userId,
      "tanaka",
    );
  });
});
