# e2e/

受入条件を Gherkin（日本語）で書いた、ブラウザのテストです。Checkly PoC の第 2 回（[docs/plans/checkly-poc.md](../docs/plans/checkly-poc.md)）で試しているもので、本採用は未定です。

アプリとは別の npm プロジェクトです。Playwright と playwright-bdd はここにだけ入れ、アプリの依存（リポジトリ直下の `package.json`）には足しません。

## 置き場所

| 場所 | 置くもの |
|---|---|
| `features/*.feature` | 受入条件。「前提・もし・ならば」で、使う人の言葉で書く |
| `steps/steps.ts` | 文と、ブラウザの操作の対応 |
| `features/accessibility*.feature`・`steps/accessibility.ts` | 画面のアクセシビリティの検査（axe）。主な画面を、明るい表示と暗い表示で開き、機械で見つかる違反（WCAG 2.1 の A・AA）が無いことを確かめる |
| `playwright.config.ts` | 当てる先と、動かすシナリオの選び方 |
| `__checks__/e2e.check.ts` | シナリオを Checkly の上で動かす定義（Playwright Check Suite） |
| `__checks__/factory.check.ts` | 定期の仕事が黙って止まっていないかを見るもの（試している段階）。仕事の側が、動くたびに Checkly へ知らせる（Heartbeat）。対象は、レビューの結果の見直し（GitHub Actions の定期の起動）と、巡回の役（Routine）の 2 つ。アプリの監視ではないが、Checkly の定義を 1 つのプロジェクトにまとめるため、ここに置く |
| `__checks__/communicate.check.ts` | 監視の状態を人に見せるもの（試している段階）。非公開のダッシュボード、公開のステータスページ（本番の監視が落ちると、障害の知らせが自動で出る）、本番のログインの画面が開けるかを 1 分おきに見る接続のモニター（タグ `uptime`。落ちると、ステータスページの「アプリへの接続」に知らせが出る） |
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
  - `@local` の付いたシナリオ（画面のアクセシビリティの検査）も、公開先では動かさない。結果がコードだけで決まり、同じコードを CI（`e2e-local`）が先に検査しているため。Checkly は実行の時間で枠を数える（30 秒ごとに 1 回）ので、公開先でも動かすと、その分だけ枠を使う。

## 画面のアクセシビリティの検査（axe）

- 部品 1 つずつは `design-system/` の Storybook で検査している。ここでは、部品を組み合わせた実際の画面を検査する（見出しの順番、画面の中での名前の重なり、デザインシステムの部品を使っていない所など、部品の検査では見つからないもの）。
- 落とすのは、WCAG 2.1 の A・AA の違反だけ。axe の「勧め」（best-practice）は、落とす線にしない（決まりではなく、axe の版が上がると増えるため）。
- axe に加えて、どの欄にもラベル（か `aria-label`・`aria-labelledby`）があることも確かめる。axe は、ラベルが無くても `placeholder` があれば「名前がある」と扱うので、placeholder だけの欄を見逃す（わざと違反を入れた PR で分かった）。
- 画面（`src/app/` の下の `page.tsx`）を足したら、`features/accessibility.feature` の表に 1 行（明るい表示と暗い表示で 2 行）足す。ほかの画面へ移すだけの画面（`/`）は、足さなくてよい。
- 落ちたときは、どの決まりの違反が、どの要素に、なぜあるか（色の差なら、文字と地の色・比率・要る比率）が、理由として出る。検査を外したり、決まりを除いたりせず、画面を直す。
- 機械で見つけられるのは、アクセシビリティの問題の一部。キーボードだけで操作できるか、読み上げの順番が意味の通る順か、は見つけられない。通ったから使いやすい、とは言えない。

## Checkly で動かす

- `__checks__/e2e.check.ts` が、シナリオを Checkly の上で動かす定義。`npx checkly deploy` で登録すると、本番に 1 日 1 回、読み取りのシナリオが動く。
- PR のプレビューには、GitHub Actions（`.github/workflows/e2e-preview.yml`）が当てる。Vercel がデプロイの完了を PR のコミットに印（`Vercel`）で付けると、Vercel のボットが PR に書いたプレビューの URL に、main のシナリオを `checkly test` で当て、結果を PR のコミットに `e2e-preview` として付ける。
  - draft でなく、画面か `e2e/` を変えた PR だけ（Checkly の実行の回数を使うため）。draft のあいだにデプロイされた PR は、Ready にしたときに当てる。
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
- 結果がコードだけで決まり、公開先で動かしても新しいことが分からないシナリオには `@local` を付ける（いまは、アクセシビリティの検査だけ）。
- 再試行はしない。ときどき落ちるシナリオは、直すか、Issue に記録する。
