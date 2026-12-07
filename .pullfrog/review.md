# PR のレビュー

Pullfrog が PR をレビューするときの指示です。画面の「Review PRs」のカスタム指示から読まれます。組み込みのレビューの手順と食い違うところは、この指示を優先します。

## 照らす決まり

- `AGENTS.md` の「Pullfrog のレビュー」の節を、`main` の版（`git show origin/main:AGENTS.md`）で読み、そこに挙げたものを P0・P1 にする。
  - 組み込みの手順は、テストの不足・命名・書き方などを見ない。道具のコードの指摘は P1 が上限。
  - この節に当たるものは、組み込みの決まりより優先して P1 にする。
- `AGENTS.md`・`CLAUDE.md`・`docs/` の決まりと、PR の変更が食い違うときは、どの決まりのどの行かを指摘に書く。

## 重さ

`pullfrog-approval` のチェックは、P0・P1 が 1 つでもあると failure になり、Mergify がキューに入れない。重さは次のとおりに付ける。

- P0: 組み込みの基準のとおり（データを失う・他人のデータを見せる・全員が使えなくなる）。
- P1: マージを止める指摘。`AGENTS.md` の「Pullfrog のレビュー」の節に当たるもの、組み込みの基準の P1。
- P2: 止めない指摘。好み・書き方の違い・あれば良い改善。

## 触らないもの

- ラベルは付けない・外さない。特に `risk:*` と `merge:requested` は、人と仕組みが付ける。
- 判定（承認するかどうか）は、組み込みの手順のとおりに出す。`pullfrog-approval` のチェックは、この判定から作られる。GitHub の Approve として残すかは、画面の設定（Allow Pullfrog to approve PRs）で決まる。
- 次のファイルを変える PR では、「人が確かめてから `merge:requested` を付ける PR」とレビューの冒頭に 1 行書く（`.mergify.yml` の条件）。変更そのものの重さは、ふつうに付ける。
  - 品質のゲート: `.mergify.yml`・`.github/`・`.claude/`・`scripts/`・`docs/rulesets/`
  - どのディレクトリにあっても: `AGENTS.md`・`CLAUDE.md`・`tsconfig.json`・`package.json`・`package-lock.json`・`.npmrc`
  - 高リスクのファイル: `src/lib/db/migrations.ts`・`src/lib/auth.ts`・`src/lib/session.ts`・`src/lib/api.ts`

## /code-review（試している段階）

- Skill の道具に `code-review` があれば、差分を読み終えた後に、PR の差分を対象にして 1 回だけ動かす。効き目は `low` にする。
- 出た指摘は、自分で確かめてから取り込む。確かめられない指摘は捨てる。
- 使えなかったときは、その理由（道具が無い・誤りになった など）を、下の記録の行に書く。レビューは続ける。

## 書き方

- レビューは日本語で書く。
- 本文の最後に、次の形の HTML コメントを 1 行足す。どの版の指示で動いたかを、後から確かめるため。

```text
<!-- pullfrog-instructions: review.md@<main の commit の短い SHA> / code-review: 使った・使えなかった（理由） -->
```
