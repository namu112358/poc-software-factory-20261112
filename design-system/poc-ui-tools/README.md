# poc-ui-tools

画面の道具を比べる PoC のための、別の npm プロジェクトです。アプリにもデザインシステムにも読み込まれません。計画は [docs/plans/ui-tools-poc.md](../../docs/plans/ui-tools-poc.md)、結果は [docs/results/ui-tools-poc.md](../../docs/results/ui-tools-poc.md) にあります。

## 置いてあるもの

| 場所 | 中身 |
|---|---|
| `shadcn/base/ui/` | shadcn/ui の CLI が、Base UI を土台に出した部品。手を入れない（`@base/ui/<名前>` で読む） |
| `shadcn/uisdk/ui/` | shadcn/ui の CLI が、ui-sdk を土台に出した部品。手を入れない（`@uisdk/ui/<名前>` で読む） |
| `src/base/`・`src/uisdk/` | 同じ画面を、それぞれの土台で作ったもの |
| `src/forms/` | 同じフォームを、React Hook Form と TanStack Form で作ったもの。検証は `schema.ts`（Zod） |
| `src/list/` | TanStack Table と nuqs で作った一覧の画面 |
| `src/styles/globals.css` | shadcn/ui のテーマ（CLI が出したもの） |

CLI が出したファイルで変えたのは、部品どうしを読む道（`@/components/ui/` を `@base/ui/`・`@uisdk/ui/` に）と、このリポジトリの整形（Oxfmt）だけです。

## コマンド（リポジトリの直下で実行する）

- `npm ci` — 直下の依存を入れる（lint の道具は、直下のものを使う）
- `npm --prefix design-system/poc-ui-tools ci` — 依存を入れる
- `npm --prefix design-system/poc-ui-tools run typecheck` — 型チェック
- `npm --prefix design-system/poc-ui-tools run lint` — `src/` を、このリポジトリのコードの検査の決まり（Oxlint）で見る
- `npm --prefix design-system/poc-ui-tools test` — Stories をテストとして Chromium で動かす（play の確かめと axe の検査）
- `npm --prefix design-system/poc-ui-tools run storybook` — 手元で Storybook を開く（http://localhost:6007）

`npm --prefix design-system/poc-ui-tools run lint:generated` は、CLI が出した部品（`shadcn/`）を同じ決まりで見ます。違反が出ますが、数を結果に書くためのもので、直していません。

## 決まり

- 版は、どれも完全に固定する（`package.json`）。
- 色は、テーマのクラスだけで書く。`style` 属性と、検査の無効化のコメントは書かない。
- 画面の文言・例文は日本語の、架空の中立な文言にする。
- テストは、Stories の play と axe の検査だけにする。
