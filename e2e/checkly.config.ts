import { defineConfig } from "checkly";
import { Frequency } from "checkly/constructs";

// Checkly の CLI の設定。チェックの定義は __checks__/ に置く。
export default defineConfig({
  projectName: "poc-software-factory-20261112 e2e",
  logicalId: "poc-software-factory-20261112-e2e",
  repoUrl: "https://github.com/namu112358/poc-software-factory-20261112",
  checks: {
    activated: true,
    muted: false,
    // 本番の定期の実行は 1 日 1 回（無料の枠を使い切らないため）。
    frequency: Frequency.EVERY_24H,
    locations: ["ap-northeast-1"],
    tags: ["poc", "e2e"],
    checkMatch: "__checks__/**/*.check.ts",
    ignoreDirectoriesMatch: ["node_modules/**", ".features-gen/**"],
  },
  cli: {
    runLocation: "ap-northeast-1",
    // 不安定なテストを隠さないため、再試行はしない。
    retries: 0,
  },
});
