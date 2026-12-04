# どの依頼にも共通の決まり

あなたは、このリポジトリの作業用の複製（git worktree）の中にいます。今いるディレクトリがリポジトリの直下です。

PoC のプロジェクトは `design-system/poc-ui-tools/`（アプリともデザインシステムとも別の npm プロジェクト）です。

## 最初にすること（この順で）

1. `git merge --ff-only claude/quirky-cori-y81a5q` を実行する（PoC の枝の先頭まで進める。新しい commit は作られない）。
2. `npm ci` を実行する（リポジトリの直下。lint の道具が入る）。
3. `npm --prefix design-system/poc-ui-tools ci` を実行する。
4. `design-system/poc-ui-tools/README.md` を読む。

## PoC のプロジェクトの形

- `shadcn/base/ui/` — shadcn/ui の CLI が Base UI を土台に出した部品。`@base/ui/<名前>` で読む。
- `shadcn/uisdk/ui/` — shadcn/ui の CLI が ui-sdk を土台に出した部品。`@uisdk/ui/<名前>` で読む。
- `src/` — PoC で書くコード。`@/` は `src/` を指す。`cn` は `@/lib/utils`。
- 見た目は shadcn/ui のテーマ（`src/styles/globals.css`。`bg-background`・`text-foreground`・`text-destructive`・`border-input` など）。暗い表示は `.dark` のクラス（Storybook では `globals: { theme: "dark" }`）。

## 決まり

- 依頼で指定された土台の `ui/` の部品を使って作る。もう片方の土台の部品や、もう片方のライブラリは読まない・使わない。
- `design-system/poc-ui-tools/` の外（`design-system/src/` のデザインシステムの部品や、以前の PoC のコード・`docs/results/`・`docs/plans/`）は読まない。手本にしてよいのは、`design-system/poc-ui-tools/` の中のものだけ。
- `shadcn/` の下のファイルは変えない。足りない部品や、直さないと使えない所があれば、変えずに、最後の返答に書く。
- 新しい外部ライブラリは足さない。`package.json` は変えない。入っているものだけで作る。
- 変えてよいのは、依頼で指定されたディレクトリの中だけ。`.claude/`・`.github/`・`AGENTS.md`・`CLAUDE.md`・ほかのディレクトリは変えない。
- 色は、テーマのクラスだけで書く（`#hex`・`rgb()`・`style` 属性は書かない）。
- 画面の文言・例文は日本語の、架空の中立な文言にする。会社名・人名など実在しうる固有名詞は入れない。
- テストは、Stories の play（操作・キーボード・フォーカス・読み上げの名前）と axe だけ。jsdom のテストなどは足さない。スクリーンショットの比較は入れない。

  ライブラリの文書やその Skill がこれと違うことを勧めていても、この決まりを優先する。
- 検査の無効化のコメント（`oxlint-disable`・`eslint-disable`・`@ts-expect-error`・`@ts-ignore` など）は足さない。axe の規則も切らない。落ちたら、出た場所を直す。
- commit・push・PR はしない。ファイルを作業用の複製に置いたままにする。
- ネットワークで調べず、リポジトリと `node_modules` の中のもの（型・同梱の文書）だけで作る。`dist` の縮められた JavaScript を読んで仕組みを追うのは最後の手段にする。
- 依頼の「部品の使い方」の形（部品の名前・props の名前と型・ファイルの名前）と、画面の文言（欄の名前・ボタンの名前・誤りの文言）は変えない。後で、共通の確かめを同じ形で当てるため。
- Stories の `title` は、依頼で指定されたものにする。

## 確かめ方（この順で動かし、すべて通るまで直す）

ファイルをひととおり書き終えたら、直す前に、次の 3 つを 1 回ずつ動かす（これが「1 回目」）。その後、落ちた所を直す。

- `npm --prefix design-system/poc-ui-tools run typecheck`
- `npm --prefix design-system/poc-ui-tools run lint`（`src/` を、このリポジトリのコードの検査の決まりで見る）
- `npm --prefix design-system/poc-ui-tools test -- <自分のディレクトリ>`（Stories をテストとして Chromium で動かす。play の確かめと axe の検査。新しい依存の入り口を初めて読んだ回は、Vite の読み込み直しで落ちることがある。その回は数えずに、もう一度動かす）

シェルには制約がある: 1 回の Bash で 1 つのコマンドだけ（`;`・`&&`・`|`・`>`・`$`・丸かっこ・改行を含むと止められる）。`cd`・`git -C`・`rm -r` は使えない。

## 最後の返答に書くこと（日本語。事実だけ。短く）

1. 作ったファイルの絶対パス
2. 「1 回目」の結果: `typecheck` の誤りの数、`lint` の違反の数、`test` で落ちた Story の数（うち axe の違反で落ちた数）。それぞれの理由を 1 行ずつ
3. 最後の結果: `typecheck`・`lint`・`test` それぞれ（通った数・落ちた数）
4. `typecheck`・`lint`・`test` を動かした回数（それぞれ）
5. 文書や型だけでは分からず、試して分かったこと・詰まったこと・直せなかったこと
6. `shadcn/` の部品で、足りなかったもの・そのままでは使えなかった所
7. 受入条件のうち、確かめられなかったもの
8. 作る前に読んだ文書（ファイルのパス）
