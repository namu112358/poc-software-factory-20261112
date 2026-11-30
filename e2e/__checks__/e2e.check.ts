import { PlaywrightCheck } from "checkly/constructs";

// Gherkin で書いたシナリオを、Checkly の上でそのまま動かす（Playwright Check Suite）。
// - PR ごと: 登録したチェックを、`checkly trigger -e ENVIRONMENT_URL=<プレビューの URL>` で起動して、プレビューに当てる。
// - マージの後: `checkly deploy` で、本番への定期の実行になる。
// どちらも、書き込みのシナリオ（@write）は playwright.config.ts が外す。
new PlaywrightCheck("e2e-gherkin", {
  name: "受入条件のシナリオ（Gherkin）",
  playwrightConfigPath: "../playwright.config.ts",
  // シナリオ（.feature）から Playwright のテストを作ってから動かす。
  testCommand: "npx bddgen && npx playwright test",
  // テストの import からはたどれないファイル（シナリオと、文と操作の対応）を一緒に送る。
  include: ["features/**/*.feature", "steps/**/*.ts"],
});
