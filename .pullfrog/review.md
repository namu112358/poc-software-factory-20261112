# PR のレビュー

Pullfrog が PR をレビューするときの指示。組み込みの手順と食い違う所は、こちらを優先する。

## 止める指摘

- `main` の `AGENTS.md` の「Pullfrog のレビュー」に挙げたものは、P1 にする。
- 決まりと食い違う変更は、どの決まりかを指摘に書く。

## 重さ

- P0・P1: マージを止める指摘。P0 は、組み込みの基準のとおり。
- P2: 止めない指摘。好み・書き方の違い・あれば良い改善。

## しないこと

- ラベルを付けない・外さない。

## 書き添えること

- 次のファイルを変える PR: 冒頭に「人が確かめてから `merge:requested` を付ける PR」と 1 行。
  - 品質のゲート: `.mergify.yml`・`.github/`・`.claude/`・`scripts/`・`docs/rulesets/`
  - どのディレクトリにあっても: `AGENTS.md`・`CLAUDE.md`・`tsconfig.json`・`package.json`・`package-lock.json`・`.npmrc`
  - 高リスクのファイル: `src/lib/db/migrations.ts`・`src/lib/auth.ts`・`src/lib/session.ts`・`src/lib/api.ts`
- 最後の行: `<!-- pullfrog-instructions: review.md@<main の短い SHA> / code-review: 使った・使えなかった（理由） -->`

## /code-review（試している段階）

Skill に `code-review` があれば、差分に 1 回だけ使う。効き目は `low`。出た指摘は、自分で確かめたものだけ取り込む。
