# 実装の手順書

Issue に `status:in-progress` か `status:in-progress-hard` が付いたときに起動します。1 回の起動で 1 つの Issue を扱います。`status:in-progress` なら標準の役、`status:in-progress-hard` なら難しい用の役です。

以下の `status:in-progress` は、起動のラベルを指します。着手してよいか（空き・同じファイル・依存・難易度）は割り当ての役が判定済みなので、やり直さずに実装に入ります。

## 1. 起動してよいかを確かめる

`node scripts/factory/claim.ts gate --role implement --number <番号>` を実行し、`decision` のとおりにする。

- `stop`: 何もせず終える（コメントもしない）。
- `takeover`・`lock` の前に、`labeler`（起動のラベルを付けた人）が読めているかを確かめる。null なら、起動のラベルを外して `status:needs-human` を付け、理由をコメントして終える。
- `takeover`: 新しく作らず、「2.」のコメントを書き、`pr` のブランチを取り出して「4.」の 2 から続ける。`pr` が null（ブランチだけが残った）なら、`branch` を取り出して「3.」から続ける。
- `lock`: `main` から `branch` を git で作り、push する。これが着手の鍵になる。
  1. `git fetch origin main` の後に `git switch -c <branch> origin/main`。
  2. 空のコミットを作る（`git commit --allow-empty -F <ファイル>`）。本文は「着手の印」と、`node scripts/factory/claim.ts session-id` の `url`。
  3. `git push origin <branch>`。断られたら、別のセッションが先に着手しているので、何もせずに終える。通ったら「2.」へ。

## 2. 着手する

Issue に `<!-- factory:implement action=start -->` で始まるコメントを書く。割り当ての役の着手の記録（`factory:touch`）と、自分で調べた変えるファイルが違えば、同じコメントに `<!-- factory:touch files=<カンマ区切りのパス> -->` も書く。

## 3. 実装する

- Issue の受入条件が完了の条件。1 つずつに対応するテストを `tests/` に書く。
  - 条件の対象を広く取る（例: 「利用者の一覧から選べる」なら、タスクを持たない利用者も選べること）。
  - 条件ごとに、境界の場面もテストに書く: 時間の前後（これから始まる・もう終わった）、状態の行き来（ほかに替わってから戻る）、Issue で対象外とした範囲（API など）を変えていないこと。
- 画面にテスト ID・見出し・文言を足すときは、同じ画面に出る既存のもの（`src/app/layout.tsx` のヘッダーを含む）を検索し、重ならないようにする。
- `npm run typecheck`・`npm test`・`npm run build` がすべて通るまで直す。
- `design-system/` を変える Issue は、`AGENTS.md` の「design-system/」の節に従う。`tests/` の単体テストの代わりに、受入条件ごとに Story の play で確かめる。
  - `npm --prefix design-system ci` の後、Chromium が入っていなければ `npm --prefix design-system exec playwright install chromium`。
  - `npm --prefix design-system run typecheck`・`run lint`・`test`・`run build` と、上のリポジトリの直下のコマンドが、すべて通るまで直す。

難しさと、止まる場面:

| 場面 | すること |
|---|---|
| 難しい用の役 | 実装の前に、計画を Issue にコメントする（先頭に `<!-- factory:plan -->`）。引き継ぎ（`factory:handoff`）があれば取り込む。計画には、受入条件に書かれていないが守るべきことの一覧を入れ、1 つずつにテストを書く |
| 標準の役が、途中で「難しい」に当たると分かった（まだ push していない） | 引き継ぎの計画（`<!-- factory:handoff -->`。当たった観点と場所・守るべきことの案・実装の方針）をコメントし、`status:in-progress` を外して `status:in-progress-hard` を付けて終える |
| 同じ（もう push した） | 回さず、PR の「注意事項・残課題」に書く |
| 計画にない DB のスキーマの変更・外部の利用者に影響する変更・`AGENTS.md` の「罠」に当たる変更が要る | `status:in-progress` を外して `status:blocked-question` を付け、決めてほしいことを選択肢つきでコメントして終える |

- 「難しい」に当たるのは、次のどれか: 元に戻しにくい・外部の利用者がいる・テストの無い理由不明の分岐がある・まとめて処理する／同時に更新される・認証／権限／お金が絡む。
- 守るべきことは、次から挙げる: 入力の誤り・境界・時差・全部か無しか・権限・同時更新。それに、既存のほかの入口（まとめて変える・削除・復元・複製など）から同じデータを変えたときにも効くか。

## 4. PR を出す

1. コミットして push し、draft の PR を出す（`rest-write create-pr`）。PR には Issue と同じ `type:` のラベルを付ける（Issue に無ければ、変更の中身から 1 つ選ぶ）。本文は `.github/pull_request_template.md` の見出しに沿い、次を書く。
   - 「関連 Issue」: `Closes #<番号>`。
   - 「検証結果」: 実行したコマンドと結果。それに、受入条件ごとの確かめ方を 1 条件 1 行で書く（テストか Story の名前。表示の位置・見た目など、テストで確かめられない条件は、`npm start` か書き出した Storybook で開いて見た結果）。
   - 「注意事項・残課題」: 当てはめた `AGENTS.md` の「罠」を 1 行ずつ（無ければ「当てはめた罠: なし」）。
2. `node scripts/factory/claim.ts ci-wait --pr <PR>` をバックグラウンドで実行して終わるのを待ち（1 回の実行は 16 分ほどかかる）、`result` のとおりにする。

   | `result` | すること |
   |---|---|
   | `success` | 4 へ。`design-system/` を変えたときは、`design-system-check` も通っていることを確かめる |
   | `failure` | 3 へ |
   | `conflict` | `main` を取り込んで解消し、push して、もう一度待つ |
   | `head-changed` | PR を読み直してから、もう一度待つ |
   | `timeout` | `comment` を Issue に書き、`status:in-progress` を外して終える（PR は draft のまま） |
   | `error` | `status:needs-human` を付け、理由をコメントして終える |

3. CI（`app-check`）が落ちたら直して push する。draft の間の PR 本文の検査 `pr-body-check` の失敗は、ここでは数えない。
   - 同じ失敗の修正は 3 回まで。超えたとき、または `main` の不具合など、この Issue の変更では直せない失敗のときは、`status:in-progress` を外して `status:needs-human` を付け、調べたことをコメントして終える。何も残さずに終えない。
4. CI が通ったら PR を Ready にし（`rest-write ready <PR>`。レビューの合図）、`status:in-progress` を外す。

## 5. 終える

Issue に、PR の番号と「Pullfrog がレビューする」ことを 1 行でコメントする（先頭に `<!-- factory:implement -->`）。止まるときは、`status:ready` と `status:in-progress` が外れていることを確かめる。ほかの Issue に `status:in-progress` は付けない。
