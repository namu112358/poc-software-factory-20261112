# factory-cf/

Issue の番（だれの番か）と期限を、GitHub のラベルではなく Cloudflare で持つ基盤の PoC です。全体は Epic #665 にあります。本採用は未定です。

アプリとは別の npm プロジェクトです。wrangler や Workers の型はここにだけ入れ、アプリの依存（リポジトリ直下の `package.json`）には足しません。

## 置き場所

| 場所 | 置くもの |
|---|---|
| `wrangler.jsonc` | Worker・Durable Object（SQLite）・Queues・D1・Cron の設定 |
| `src/index.ts` | Worker の入り口。今は `GET /health` に 200 を返すだけ |
| `src/core/` | 番の移りと関門を決める関数。Cloudflare にも GitHub にも触らない（#669） |
| `test/core/*.test.ts` | `src/core/` のテスト。Node の `node:test` で動かし、依存を使わない |
| `test/worker/*.test.ts` | Worker のテスト。Vitest で、Worker の実行環境（workerd）の中で動かす |
| `migrations/` | D1 の表のマイグレーション（使う Issue で足す） |

## 動かし方（リポジトリの直下から）

```bash
npm --prefix factory-cf ci
```

| コマンド | すること |
|---|---|
| `npm --prefix factory-cf run typecheck` | 型チェック。先に `wrangler types` で、設定から Workers の型（`worker-configuration.d.ts`）を作る |
| `npm --prefix factory-cf run lint` | コードの検査（Oxlint）。ルールはアプリと同じ check-presets の `base.json` |
| `npm --prefix factory-cf test` | `test/core/` と `test/worker/` のテストを、この順に動かす |

- `worker-configuration.d.ts` は作られるファイルなので、commit しません。`wrangler.jsonc` を変えたら、`npm --prefix factory-cf run types` で作り直します。
- `test/core/` にテストが無いときは、0 件で通ります。
- Worker のテストは、Cloudflare に接続しません（`remoteBindings: false`）。Durable Object・D1・Queues は手元で模したものを使います。

## Worker のテストの書き方

`cloudflare:workers` の `exports` で Worker を呼び、`env` で設定の結び付き（`DIRECTOR`・`DB`・`FIRE_QUEUE` など）を使います。Durable Object の中を確かめるときは、`cloudflare:test` の `runInDurableObject` を使います。

```ts
import { runInDurableObject } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";

const response = await exports.default.fetch("https://factory-cf.example/health");
const stub = env.DIRECTOR.getByName("main");
await runInDurableObject(stub, (_instance, state) => state.storage.sql.exec("SELECT 1"));
const row = await env.DB.prepare("SELECT 1 AS one").first();
```

D1 の表は、テストの前に作ります。`@cloudflare/vitest-plugin` の `readD1Migrations` で読み、`cloudflare:test` の `applyD1Migrations` で当てます。

## デプロイの前に人がすること

デプロイは人の作業です（#666）。今は、手元のテストだけで確かめています。

### `wrangler.jsonc` の仮の値を置き換える

| 項目 | 今の値 | 置き換える値 |
|---|---|---|
| `account_id` | 0 が 32 個 | Cloudflare のアカウントの ID |
| `d1_databases[0].database_id` | 0 の UUID | `npx wrangler d1 create factory-cf` が返す ID |

Queues は、`npx wrangler queues create <名前>` で先に作ります。名前は `factory-cf-fire`（起動の依頼）と `factory-cf-github-sync`（GitHub への写し）です。

### 秘密の値を置く

秘密の値は、ファイルに書きません。`npx wrangler secret put <名前>` で、Cloudflare の秘密の値の置き場に入れます。手元で試すときは `.dev.vars` に書きます（commit しない）。

| 名前 | 中身 | 使い始める段階 |
|---|---|---|
| `GITHUB_WEBHOOK_SECRET` | GitHub の Webhook の秘密の値。署名（HMAC）を確かめる | P1 |
| `SIGNAL_KEY` | フックの知らせの鍵。Routine の環境にも同じ値を置く | P1 |
| `STATE_READ_KEY` | 今の番と期限を読むだけの鍵 | P2 |
| `ROUTINE_FIRE_TOKEN` | 実装の Routine を `/fire` で起動するトークン | P3 |
| `GITHUB_TOKEN` | GitHub へラベルとコメントを写すトークン | P3 |
