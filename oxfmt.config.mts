// 整形（npm run format）。設定は development-rule の TypeScript 向けをそのまま使い、このリポジトリで整形しないものだけを足す。
import base from "textlint-rule-preset-development-rule/typescript/oxfmt";

export default {
  ...base,
  ignorePatterns: [
    ...base.ignorePatterns,
    // 外から写した Skills と、その指紋。手で直さない（scripts/sync-skills.sh で更新する）
    ".claude/skills/**",
    "scripts/skills.lock.json",
    // 道具が書く基準のファイル
    "*-baseline.json",
  ],
};
