# Issue のラベル

Pullfrog が Issue にラベルを付けるときの指示です。画面の「Label issues」のカスタム指示から読まれます。

Issue には次のラベルだけを付けること。ここに無いラベルは作らない・付けない。

1. `type:`（必ず 1 つ）
   - `feat`・`fix`・`refactor`・`perf`・`docs`・`test`・`ci`・`chore` から、内容に最も近いものを選ぶ。
2. `difficulty:`（実装する Issue には必ず 1 つ）
   - `difficulty:low`: 文言・型・設定などの小さな修正。変更はおおむね 1 ファイルで、仕様に迷いがない。
   - `difficulty:mid`: 1 つの機能の中で完結する実装やバグの修正。変更は数ファイル。
   - `difficulty:high`: 複数の層（画面・API・DB など）にまたがる変更、設計の判断が要るもの、原因が分からない不具合、仕様があいまいなもの。
   - 迷ったときは高いほうを選ぶ。
3. `kind:`（当たるときだけ）
   - `kind:epic`: 複数の Issue をまとめる親。
   - `kind:kaizen`: 進め方の改善の記録。
   - `kind:spike`: 調べるだけで、コードの変更をマージしない。
   - `kind:` を付けた Issue には `difficulty:` を付けない。

付けてはいけないラベル: `claude:*`・`status:*`・`risk:*`・`merge:*`（人や仕組みが付ける）。

ラベルを付けた理由（特に `difficulty:` の根拠と、変更しそうなファイル）を、1〜3 行でコメントする。コメントの最後に、次の形の HTML コメントを 1 行足す。

```text
<!-- pullfrog-instructions: label.md@<main の commit の短い SHA> -->
```
