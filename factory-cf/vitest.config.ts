import { cloudflareTest } from "@cloudflare/vitest-plugin";
import base from "textlint-rule-preset-check-presets/typescript/vitest/base.mjs";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  base,
  defineConfig({
    plugins: [
      cloudflareTest({
        remoteBindings: false,
        wrangler: { configPath: "./wrangler.jsonc" },
      }),
    ],
    test: {
      include: ["test/worker/**/*.test.ts"],
    },
  }),
);
