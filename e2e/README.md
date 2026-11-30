# e2e/

受入条件を Gherkin（日本語）で書いた、ブラウザのテストです。Checkly PoC の第 2 回（[docs/plans/checkly-poc.md](../docs/plans/checkly-poc.md)）で試しているもので、本採用は未定です。

アプリとは別の npm プロジェクトです。Playwright と playwright-bdd はここにだけ入れ、アプリの依存（リポジトリ直下の `package.json`）には足しません。

## 置き場所

| 場所 | 置くもの |
|---|---|
| `features/*.feature` | 受入条件。「前提・もし・ならば」で、使う人の言葉で書く |
| `steps/steps.ts` | 文と、ブラウザの操作の対応 |
| `playwright.config.ts` | 当てる先と、動かすシナリオの選び方 |

## 動かし方（リポジトリの直下から）

```bash
npm --prefix e2e ci
```

```bash
npm run build
```

```bash
npm --prefix e2e test
```

アプリが起動していなければ、テストが `npm start` で起動します（先にビルドが要ります）。

## 当てる先と、動くシナリオ

- 何も指定しなければ、手元のアプリ（`http://localhost:3000`）に当て、すべてのシナリオを動かす。
- 環境変数 `ENVIRONMENT_URL`（Vercel のデプロイから Checkly が渡す）か `BASE_URL` があれば、その URL に当て、`@write` の付いたシナリオは動かさない。
  - 理由: 公開先は DB がサーバーごとに別で、作ったものを別の画面で読むシナリオは、アプリが正しくても落ちる（[docs/architecture.md](../docs/architecture.md)）。ログインの誤りを数えるシナリオも、公開先の利用者をロックするので動かさない。

## 書き方の決まり

- シナリオは、使う人から見た振る舞いで書く。ボタンの色・HTML の形・画面全体の文字は確かめない（[AGENTS.md](../AGENTS.md) の規約）。
- 書き込みをするシナリオには `@write` を付ける。
- 再試行はしない。ときどき落ちるシナリオは、直すか、Issue に記録する。
