import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// Stories をそのままテストとして、本物のブラウザ（Chromium）で動かす（design-system と同じ形）。
// play 関数の確かめと、axe の検査（.storybook/preview.tsx の a11y.test）がかかる。
export default defineConfig({
  // 部品が読む依存を、先に挙げておく。挙げないと、Vite が途中で依存を見つけて読み込み直し、
  // 入れた直後の 1 回目のテストが「Failed to fetch dynamically imported module」で落ちる。
  optimizeDeps: {
    include: [
      "@base-ui/react",
      "@base-ui/react/button",
      "@base-ui/react/checkbox",
      "@base-ui/react/dialog",
      "@base-ui/react/input",
      "@base-ui/react/popover",
      "@base-ui/react/select",
      "@base-ui/react/separator",
      "@base-ui/react/toggle",
      "@hookform/resolvers/zod",
      "@tanstack/react-form",
      "@tanstack/react-table",
      "@ui-sdk/core",
      "@ui-sdk/react/button",
      "@ui-sdk/react/calendar",
      "@ui-sdk/react/checkbox",
      "@ui-sdk/react/combobox",
      "@ui-sdk/react/dialog",
      "@ui-sdk/react/input",
      "@ui-sdk/react/popover",
      "@ui-sdk/react/primitive",
      "@ui-sdk/react/select",
      "@ui-sdk/react/separator",
      "class-variance-authority",
      "cn",
      "lucide-react",
      "nuqs",
      "nuqs/adapters/testing",
      "react-day-picker",
      "react-day-picker/locale",
      "react-hook-form",
      "zod",
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        plugins: [
          storybookTest({ configDir: fileURLToPath(new URL("./.storybook", import.meta.url)) }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
