import { defineConfig } from "@playwright/test";
import { defineBddConfig } from "playwright-bdd";

// 当てる先。Vercel のデプロイから Checkly が動かすときは ENVIRONMENT_URL（プレビューか本番の URL）が入る。
// 無ければ、手元か CI で起動したアプリ（http://localhost:3000）に当てる。
const remoteUrl = process.env.ENVIRONMENT_URL ?? process.env.BASE_URL;
const baseURL = (remoteUrl ?? "http://localhost:3000").replace(/\/$/, "");

// 公開先（Vercel）は DB がサーバーごとに別なので、書き込みのシナリオ（@write）は動かさない。
// 手元と CI は DB が 1 つなので、すべて動かす。
const testDir = defineBddConfig({
  features: "features/**/*.feature",
  steps: "steps/**/*.ts",
  language: "ja",
  tags: remoteUrl ? "not @write" : undefined,
});

export default defineConfig({
  testDir,
  // 不安定なテストを隠さないため、再試行はしない（AGENTS.md の規約）。
  retries: 0,
  // 書き込みのシナリオが同じ DB を触るので、1 つずつ動かす。
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "ja-JP",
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
