# Routine の代わりに、Pullfrog で PR をレビューできるか

実施日: 2026-12-06（Routine はすべて一時停止した状態で試した）

## 結論（ここまで）

- **手で起動したレビューは、Routine が見落とした誤りを見つけた。** #623 で、巡回の手順書の手順の順番の矛盾を「必須」として指摘した。同じ PR を、Routine のレビューは 2 回とも ok にしていた。
- **ただ、確かめの深さは Routine に届いていない。** 依存パッケージを入れられず、型チェック・ビルド・lint を流せなかった。流せたのは、依存の要らない単体テストのファイル 1 つだけ。
- **いまのマージの流れには、そのままではつながらない。** Pullfrog のレビューは、Mergify がキューに入れる条件（`factory-review`）にならない。
- **PR が Ready になると、約 2 秒で自動のレビューが起動した。** draft のあいだは起動しなかった。
- **Claude のサブスクの鍵から、API キーに替えた。** Anthropic の規約では、サブスクの鍵を外の道具で使うことも、組織でアカウントを分け合うこともできない（下の「分かった制約」）。API キーでのレビュー 1 回の費用は、0.31 ドルと表示された。

## Pullfrog の仕組み

- GitHub App と、リポジトリに置くワークフロー（`.github/workflows/pullfrog.yml`）の 2 つでできている。
  - ワークフローの入口は、手での起動（`workflow_dispatch`）だけ。
  - App が GitHub のイベント（PR ができた・Ready になった・コメントが付いた、など）を受け、設定に合うものだけ、このワークフローを起動する。
- エージェントは Claude Code そのもの。Pullfrog は、GitHub の操作をする道具（MCP）と、権限の絞り込みを足して包む。
  - シェルのコマンドも Pullfrog の道具で動くので、このリポジトリの Bash のフック（`.claude/hooks/bash-guard.mjs`）は効かない。
  - `AGENTS.md` を読むように指示されている。
- **設定は、リポジトリのファイルではなく、Pullfrog のサーバーにある。** Pullfrog の画面か、`npx pullfrog config` で読み書きする。
  - どのイベントで動くか（`review.mode`・`review.drafts`・`issue.mode` など）、書き込み権限の無い人に応えるか（`*.non-collaborators`）、Approve してよいか（`review.approve`）などがある。
  - 項目の一覧は `npx pullfrog config keys` で出る（通信なしで出せる）。
- モデルは Claude の契約で動かした（`npx pullfrog auth claude` で鍵を Pullfrog の側に保存）。モデルは Opus 5.5 が選ばれた。
  - 後で、Claude Console の API キーに替えた（下の「分かった制約」）。
- 料金は、個人のアカウントのリポジトリと公開のリポジトリなら無料（README の「Pricing」）。モデルの使用量は、Claude の契約から引かれる。

## 入れた形

- ワークフローは、Pullfrog の画面が main に直接コミットした（PR を通っていない）。main の保護には管理者の例外があり、持ち主の名前のコミットとして通った。
- 中身は Pullfrog の配る形に、整形と、action を tag でなく commit で指す変更だけを加えた。action の版は自動では上がらないので、上げるときは手で commit を替える。
- push の権限は既定（`enabled`）で、Pullfrog の git のトークンは `contents: write` と `workflows: write` を持つ。
  - main への push は、Pullfrog の App が保護の例外に入っていないので、断られる。Pullfrog は自分のブランチを `pullfrog/<番号>-...` で作る。

## 手で起動して確かめた

Actions の画面から、依頼文を渡して 2 回起動した。

| 回 | 依頼 | 結果 | かかった時間 | 費用の表示 |
|---|---|---|---|---|
| 1 | `README.md` と `docs/product.md` を読み、だれの何のためのアプリかを 3 行で答える。書き込みはしない | 正しく答えた。コメント・ブランチは作らなかった。答えはワークフローのログと出力（`result`）にだけ残った | 約 50 秒 | 0.59 ドル |
| 2 | #623 をレビューする。指摘に 必須・任意 を付け、マージしてよいかの結論を書く。コードの変更・ラベル・draft の切り替えはしない | レビューを 1 つ書いた（必須 1・任意 2）。行ごとの指摘が 1 つ付いた | 約 3 分 | 1.17 ドル |

- 費用の表示は、ログに出る API の料金に換算した値。Claude の契約で動かしたので、実際には契約の使用量から引かれる。

### #623 のレビューを、Routine のレビューと比べた

#623 は、巡回の役が動いているかを Checkly で見る PR（手順書とスクリプトの変更）。

| | Pullfrog | Routine（2 回） |
|---|---|---|
| 結論 | 必須 1・任意 2。「必須を直すまでマージしない」 | 2 回とも ok（必須なし・任意 1〜2） |
| 照らしたもの | PR 本文の「変更内容」・`AGENTS.md`・本文が参照する #614・#615・#620・#621 | PR 本文の「変更内容」・衝突を解消した箇所 |
| 動かして確かめたこと | 単体テストのファイル 1 つ（Pullfrog のレビューによると 162 件が通過） | 型チェック・単体テスト全体（1,427 件）・ビルド・lint |

- **必須の指摘は正しかった。** 手順書の「4.」は、知らせが届かなかった理由を「3.」の集計のコメントに書くよう求めている。
  - ところが「3.」のコメントは「4.」より先に書き終わっていて、Routine が使うコメントの書き込みには書き換えの種類が無い。指示どおりに動くと、理由だけの 2 つ目のコメントが増えうる。
- 任意の 2 つ（マージした直後から監視が落ちた状態になる・本文に書かれていない文書の追記がある）も、PR の中身と合っていた。

### レビューを書いたことで起きたこと

- **行ごとの指摘のスレッドが 1 つでき、解決するまで #623 はマージできない。** main の保護が、スレッドをすべて解決することを求めているため。
- **レビュー済みの印（`factory-review`）は変わらなかった。** 印として数えるのは書き込み権限のある人のレビューだけで、Pullfrog のレビュー（`pullfrog[bot]`）はリポジトリとの関係が `NONE` だった。
- レビューの末尾に「Fix all」のリンクが付く。押すと、Pullfrog が指摘を直す実行が起動する。

## 自動の起動を確かめた

試しの PR（この結果の文書を足す PR）で、Pullfrog の画面の設定のまま確かめた。

- draft で作ってから 3 分のあいだ、Pullfrog は起動しなかった。
- Ready にすると約 2 秒で起動し、約 1 分半でレビューを書いた。結論は Approve で、指摘は 0 件。モデルは Sonnet 5.5 だった。
- Approve が有効になっていた。AI の承認を人の承認と分けるなら、`review.approve` を `false` にする。
- PR のチェックに `pullfrog` と `pullfrog-approval` が足された。

API キーに替えた後、同じ PR を draft に戻し、`npm ci` と lint を直す変更を足してから、もう一度 Ready にした。

- 数秒で起動し、約 1 分半で Approve のレビューを書いた。ログに、Pullfrog の側に保存した API キーを選んだと出た（`selected ANTHROPIC_API_KEY`）。費用の表示は 0.31 ドル。
- レビューは英語で書かれた。1 回目は日本語だった。`AGENTS.md` の「応答は日本語で書く」は、毎回は守られない。
- 任意の指摘が 1 つ付いた。依存を tag（`#v1.2.0`）ではなく commit で指すべき、というもの。採った。
  - tag は付け替えられるので、付け替えた先のコードが、次の `npm install` で入りうる。lock ファイルが守るのは `npm ci` だけ。
  - 同じ理由で、Pullfrog のワークフローの 2 つの action も、動いていた版の commit で指すようにした。Pullfrog の action には API キーが渡るため。
- その後に commit を push すると、約 10 秒で再レビューが起動した。前のレビューからの差分だけを読み、Approve した。費用の表示は 0.15 ドル。

## 分かった制約

- **Claude のサブスクの鍵は使えない。** Anthropic の文書と規約から、次のように読める。続けるなら、Claude Console の API キー（Commercial Terms）で動かす。
  - サブスクのログインは、Claude Code と Anthropic 自身のアプリの通常の利用のためのもの。外の道具で使うと規約違反になる（[Claude Code の法務・コンプライアンス](https://code.claude.com/docs/ja/legal-and-compliance)）。
  - 個人の契約の規約は、ログイン情報を他人に渡すこと、アカウントを他人に使わせること、API キー以外での自動の利用を禁じている（[Consumer Terms](https://www.anthropic.com/legal/consumer-terms)）。
- **依存パッケージを入れられなかった。** `npm ci` が、`namu112358/development-rule` を git で取るところで `Permission denied (publickey)` になり、Pullfrog は依存なしで動いた。
  - CI の `app-check` も、2026-12-04 から同じ誤りで落ちていた（Pullfrog を入れる前から）。development-rule は check-presets に置き換わり、指していた commit が無くなっていた。
  - 依存を check-presets に替えて、`npm ci` と lint が通るようにした。check-presets で増えたルールの違反は、コードのものを一覧に載せて据え置き、文書のものは直した。
- **Pullfrog は、PR ではなく main の依存を入れる。** ワークフローを main で起動し、PR のブランチへ切り替える前に `npm ci` を流すため。
  - 上の直しを足した PR のレビューでも、`npm ci` は main の古い依存で落ちた。直しが main に入るまでは、Pullfrog は依存なしで動く。
  - 依存を変える PR を、変えた後の依存で確かめることはできない。
- **レビューの結果が、Mergify の条件にならない。** レビューを通った PR も、自動ではキューに入らず、`merge:requested` を付けても条件（`factory-reviewed`）を満たさない。Pullfrog は結論をチェックとして出せる（`review.approval-check`）ので、条件をそれに置き換える道はある（試していない）。
- **Pullfrog の PR は、Routine の起動の条件に当たらない。** ブランチが `claude/` で始まらないので、Routine を動かしていても、Pullfrog の PR はレビューも修正もされない。

## まだ確かめていないこと

- 書き込み権限の無い人の `@pullfrog` や PR を、設定どおりに断るか。
- 依存を入れられる状態でのレビュー（型チェック・ビルドを流したうえでの判断）。
- 画面の変更のレビュー（#623 は手順書とスクリプトの PR）。
