# poc-ui-tools

画面の道具を比べる PoC のための、別の npm プロジェクトです。アプリにもデザインシステムにも読み込まれません。計画は [docs/plans/ui-tools-poc.md](../../docs/plans/ui-tools-poc.md)、結果は [docs/results/ui-tools-poc.md](../../docs/results/ui-tools-poc.md) にあります。

## 置いてあるもの

| 場所 | 中身 |
|---|---|
| `shadcn/base/ui/` | shadcn/ui の CLI が、Base UI を土台に出した部品。手を入れない（`@base/ui/<名前>` で読む） |
| `shadcn/uisdk/ui/` | shadcn/ui の CLI が、ui-sdk を土台に出した部品。手を入れない（`@uisdk/ui/<名前>` で読む） |
| `src/base/`・`src/uisdk/` | 同じ画面を、それぞれの土台で作ったもの |
| `src/base-nodocs/`・`src/uisdk-nodocs/` | 同梱の文書と Skill を読ませない条件で作ったもの（コンボボックスと、並べ替えられる一覧） |
| `src/forms/` | 同じフォームを、React Hook Form と TanStack Form で作ったもの。検証は `schema.ts`（Zod） |
| `src/list/` | TanStack Table と nuqs で作った一覧の画面 |
| `src/styles/globals.css` | shadcn/ui のテーマ（CLI が出したもの） |
| `requests/` | エージェントに渡した依頼文（`common.md` と、作るものごとの `issue-*.md`）。記録として置いている |
| `acceptance/` | どの成果物にも同じものを当てた、受入条件の確かめ（共通の確かめ）。部品の隣に写して流す。ふだんのテストには入らない |
| `scripts/size.mjs` | 部品ごとの JavaScript の大きさを測る |

`src/` の部品は、エージェントが 1 回で作ったままのものです。共通の確かめで見つかった不具合（TanStack Form の版）も、比べの記録として直していません。

CLI が出したファイルで変えたのは、部品どうしを読む道（`@/components/ui/` を `@base/ui/`・`@uisdk/ui/` に）と、このリポジトリの整形（Oxfmt）だけです。

## コマンド（リポジトリの直下で実行する）

- `npm ci` — 直下の依存を入れる（lint の道具は、直下のものを使う）
- `npm --prefix design-system/poc-ui-tools ci` — 依存を入れる
- `npm --prefix design-system/poc-ui-tools run typecheck` — 型チェック
- `npm --prefix design-system/poc-ui-tools run lint` — `src/` を、このリポジトリのコードの検査の決まり（Oxlint）で見る
- `npm --prefix design-system/poc-ui-tools test` — Stories をテストとして Chromium で動かす（play の確かめと axe の検査）
- `npm --prefix design-system/poc-ui-tools run size` — 部品を 1 つだけ描く入り口をビルドし、JavaScript の大きさ（縮めた後・gzip の後）を表で出す
- `npm --prefix design-system/poc-ui-tools run storybook` — 手元で Storybook を開く（http://localhost:6007）

`npm --prefix design-system/poc-ui-tools run lint:generated` は、CLI が出した部品（`shadcn/`）を同じ決まりで見ます。違反が出ますが、数を結果に書くためのもので、直していません。

## 決まり

- 版は、どれも完全に固定する（`package.json`）。
- 色は、テーマのクラスだけで書く。`style` 属性と、検査の無効化のコメントは書かない。
- 画面の文言・例文は日本語の、架空の中立な文言にする。
- テストは、Stories の play と axe の検査だけにする。
