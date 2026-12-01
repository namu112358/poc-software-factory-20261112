# e2e/

受入条件を Gherkin（日本語）で書いた、ブラウザのテストです。Checkly PoC の第 2 回（[docs/plans/checkly-poc.md](../docs/plans/checkly-poc.md)）で試しているもので、本採用は未定です。

アプリとは別の npm プロジェクトです。Playwright と playwright-bdd はここにだけ入れ、アプリの依存（リポジトリ直下の `package.json`）には足しません。

## 置き場所

| 場所 | 置くもの |
|---|---|
| `features/*.feature` | 受入条件。「前提・もし・ならば」で、使う人の言葉で書く |
| `steps/steps.ts` | 文と、ブラウザの操作の対応 |
| `playwright.config.ts` | 当てる先と、動かすシナリオの選び方 |
| `__checks__/e2e.check.ts` | シナリオを Checkly の上で動かす定義（Playwright Check Suite） |
| `__checks__/factory.check.ts` | 定期の仕事が黙って止まっていないかを見るもの（試している段階）。仕事の側が、動くたびに Checkly へ知らせる（Heartbeat）。アプリの監視ではないが、Checkly の定義を 1 つのプロジェクトにまとめるため、ここに置く |
| `__checks__/communicate.check.ts` | 監視の状態を人に見せるもの（試している段階）。非公開のダッシュボード、公開のステータスページ（本番の監視が落ちると、障害の知らせが自動で出る）、メンテナンスの時間帯 |
| `checkly.config.ts` | Checkly の CLI の設定（本番への定期の実行の間隔と場所） |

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

## Checkly で動かす

- `__checks__/e2e.check.ts` が、シナリオを Checkly の上で動かす定義。`npx checkly deploy` で登録すると、本番に 1 日 1 回、読み取りのシナリオが動く。
- PR のプレビューには、GitHub Actions（`.github/workflows/e2e-preview.yml`）が当てる。Vercel がデプロイの完了を PR のコミットに印（`Vercel`）で付けると、Vercel のボットが PR に書いたプレビューの URL に、main のシナリオを `checkly test` で当て、結果を PR のコミットに `e2e-preview` として付ける。draft でなく、画面か `e2e/` を変えた PR だけ（Checkly の実行の回数を使うため）。draft のあいだにデプロイされた PR は、Ready にしたときに当てる。
  - 土台が古い PR（分かれた後に、main の画面かシナリオが変わっている PR）には当てない。古い画面に、新しい画面向けのシナリオを当てると、PR の変更と関係のない理由で落ちるため。main を取り込むと当たる。
  - 当たるのは main のシナリオなので、PR で足した・直したシナリオは、プレビューには当たらない（その PR の中では、`e2e-local` が確かめる）。
  - `e2e-preview` が落ちたときは、印のリンクから GitHub Actions の実行を開く。まとめに、Checkly の結果の表と、テストセッション（落ちたシナリオ・動画・画面の写し）へのリンクが出る。
  - 同じコミットには 1 回だけ当てる（Checkly の実行の回数を使うため）。もう一度当てたいときは、GitHub Actions でその実行をやり直す（Re-run）。
- 手で当てるときは、登録したチェックを、環境変数 `ENVIRONMENT_URL` にプレビューの URL を渡して起動する（`npx checkly trigger`）。
- プレビューは Vercel の保護の内側にある。保護を通す値（Checkly の秘密の環境変数）は、ホスト名が Vercel の付けるこのプロジェクトのプレビューの形のときだけ送る（`playwright.config.ts`）。
- main の `e2e/` が変わると、GitHub Actions（`.github/workflows/e2e.yml` の `e2e-monitoring`）が `checkly deploy` で本番の監視を同じシナリオに合わせる。
- PR ごとに、GitHub Actions（`e2e-local`）が、CI の中で起動したアプリにすべてのシナリオを当てる。こちらは Checkly を使わない。
- 環境変数 `CHECKLY_REPORT=1` を付けて `npm --prefix e2e test` を動かすと、手元や CI の実行の結果を Checkly のテストセッションへ送る（`CHECKLY_API_KEY` と `CHECKLY_ACCOUNT_ID` が要る）。
- GitHub Actions では、`e2e` のワークフローを main のブランチで手で起動する（Run workflow）と、`e2e-report` のジョブが、main のコードですべてのシナリオを当て、結果とトレースを Checkly へ送る。PR ごとには送らない（秘密の値を PR のコードに渡さないため）。
- 落ちたシナリオには、画面の動画が残る。

結果は [docs/results/checkly-poc.md](../docs/results/checkly-poc.md) の「第 2 回」。

## 書き方の決まり

- 確かめ（`expect`）には、受入条件の文で読める日本語の説明を付ける。落ちたときに、その文が理由として出る。
- 手順の前提（例: ログインの後の画面がエラーでない）は、その手順の中で確かめる。後の手順が遠い理由で落ちるのを防ぐ。
- 一覧の絞り込みを変えるシナリオには `@view-prefs` を付ける（終わりに、覚えた条件を消す）。

- シナリオは、使う人から見た振る舞いで書く。ボタンの色・HTML の形・画面全体の文字は確かめない（[AGENTS.md](../AGENTS.md) の規約）。
- 書き込みをするシナリオには `@write` を付ける。
- 再試行はしない。ときどき落ちるシナリオは、直すか、Issue に記録する。
