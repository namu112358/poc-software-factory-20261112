import { createChecklyReporter } from "@checkly/playwright-reporter";
import { defineConfig } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

// 当てる先。Vercel のデプロイから Checkly が動かすときは ENVIRONMENT_URL（プレビューか本番の URL）が入る。
// 無ければ、手元か CI で起動したアプリ（http://localhost:3000）に当てる。
// Checkly の上で動くとき（CHECKLY=1）に当てる先が無ければ、本番に当てる（定期の実行）。
const PRODUCTION_URL = "https://poc-software-factory-20261112.vercel.app";
const remoteUrl =
  process.env.ENVIRONMENT_URL ??
  process.env.BASE_URL ??
  (process.env.CHECKLY ? PRODUCTION_URL : undefined);
const baseURL = (remoteUrl ?? "http://localhost:3000").replace(/\/$/, "");

// プレビューは Vercel の保護の内側にあるので、Protection Bypass for Automation の値（Checkly の秘密の環境変数）を
// ヘッダーで送る。x-vercel-skip-toolbar は、プレビューに差し込まれる Vercel のツールバーを止める
// （ツールバーの通信が失敗として数えられるのと、値をツールバーのホストへ送らないため）。
// 値を送るのは、このプロジェクトの Vercel のプレビューのホストにだけ。当てる先は実行のときに外から渡せるので、
// ほかのホストを渡されても値を送らないようにする。Vercel のプロジェクト名はだれでも取れるので、
// Vercel が付ける 2 つの形だけを通す。
//   - デプロイごとの URL: poc-software-factory-20261112-<9 文字>.vercel.app
//     （名前が長いので、Vercel がチームの名前を落とした短い形になる。チームの名前を必須にはできない）
//   - ブランチの URL:     poc-software-factory-20261-git-<…>-namu112358-7723s-projects.vercel.app
// ふだんは、URL は Vercel が決める（.github/workflows/e2e-preview.yml が、Vercel のボットが PR に書いたブランチの URL を使う）。
// 残る弱み: 同じ形の名前を Vercel で取られた場合までは防げない。
//          extraHTTPHeaders は、ページが出すすべての要求（ほかのホストへの要求も）に付く。
const bypass = process.env.VERCEL_BYPASS_POC_SOFTWARE_FACTORY;
const OWN_PREVIEW_HOSTS = [
  /^poc-software-factory-20261112-[a-z0-9]{9}(-namu112358-7723s-projects)?\.vercel\.app$/,
  /^poc-software-factory-20261-git-[a-z0-9-]+-namu112358-7723s-projects\.vercel\.app$/,
];
const previewHost = new URL(baseURL).hostname;
const isOwnPreview =
  remoteUrl !== undefined &&
  baseURL.startsWith("https://") &&
  OWN_PREVIEW_HOSTS.some((pattern) => pattern.test(previewHost));
// Checkly は、チェックの要求に、アプリの側の記録（OpenTelemetry のトレース）と結び付けるための目印
// （traceparent・tracestate）を足す。ただし、extraHTTPHeaders を自分で設定したチェックには足さない。
// プレビューでは下で設定するので、Checkly が渡す値（CHECKLY_TRACEPARENT・CHECKLY_TRACESTATE）を自分で足す。
// 値が無いとき（Checkly の外、Checkly のトレースが無効のとき）は足さない。
const traceHeaders: Record<string, string> = {};
if (process.env.CHECKLY_TRACEPARENT) {
  traceHeaders.traceparent = process.env.CHECKLY_TRACEPARENT;
  if (process.env.CHECKLY_TRACESTATE) traceHeaders.tracestate = process.env.CHECKLY_TRACESTATE;
}
const previewHeaders =
  isOwnPreview && remoteUrl !== PRODUCTION_URL && bypass
    ? { "x-vercel-protection-bypass": bypass, "x-vercel-skip-toolbar": "1", ...traceHeaders }
    : undefined;

// 公開先（Vercel）は DB がサーバーごとに別なので、書き込みのシナリオ（@write）は動かさない。
// 結果がコードだけで決まるシナリオ（@local。画面のアクセシビリティの検査）も、公開先では動かさない。
// 同じコードを CI が先に検査していて、公開先でもう一度動かしても新しいことは分からない。Checkly は実行の時間で
// 枠を数える（30 秒ごとに 1 回）ので、動かすと、その分だけ枠を使う。
// 手元と CI は、すべて動かす。
const testDir = defineBddConfig({
  features: "features/**/*.feature",
  steps: "steps/**/*.ts",
  language: "ja",
  tags: remoteUrl ? "not @write and not @local" : undefined,
});

export default defineConfig({
  testDir,
  // 不安定なテストを隠さないため、再試行はしない（AGENTS.md の規約）。
  retries: 0,
  // 書き込みのシナリオが同じ DB を触るので、1 つずつ動かす。
  workers: 1,
  // CHECKLY_REPORT=1 のときだけ、手元や CI の実行の結果を Checkly のテストセッションへ送る
  // （CHECKLY_API_KEY と CHECKLY_ACCOUNT_ID が要る）。保護を通す値は、送る前に伏せる。
  reporter: process.env.CHECKLY_REPORT
    ? [
        ["list"],
        createChecklyReporter({
          sessionName: "e2e（手元・CI の実行）",
          scrubbing: { envVars: ["VERCEL_BYPASS_POC_SOFTWARE_FACTORY"] },
        }),
      ]
    : [["list"]],
  use: {
    baseURL,
    // 落ちたときだけ、トレースを残す（落ちた理由を、人や Checkly の AI の分析が探る材料にする）。
    // トレースには要求のヘッダーが残る。保護を通す値を送るとき（プレビュー）は、Checkly の上で動くときだけ残す。
    // Checkly は、秘密の環境変数の値を、トレースの中でも伏せ字にする（docs/results/checkly-poc.md で確かめた）。
    // Checkly の外（手元など）でプレビューに当てるときは、値がそのままトレースに入るので、取らない。
    // 値を Checkly の「秘密でない」環境変数に移すと、伏せられなくなる。移さない。
    trace: previewHeaders && !process.env.CHECKLY ? "off" : "retain-on-failure",
    // 落ちたときだけ、画面の動画を残す（動画には要求のヘッダーは写らない）。
    video: "retain-on-failure",
    locale: "ja-JP",
    extraHTTPHeaders: previewHeaders,
  },
  // 手元と CI では、ビルド済みのアプリを起動して当てる（先にリポジトリの直下で npm run build）。
  webServer: remoteUrl
    ? undefined
    : {
        command: "npm --prefix .. start",
        url: `${baseURL}/login`,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
