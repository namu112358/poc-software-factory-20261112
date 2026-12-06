import type { Decorator, Preview } from "@storybook/react-vite";

import "../src/styles/globals.css";

/**
 * ツールバーの「表示」で、明るい・暗い、を切り替える。
 * shadcn/ui のテーマは `.dark` のクラスで暗い表示になるので、Story ごとの枠にクラスを付ける。
 */
const withTheme: Decorator = (Story, context) => {
  const dark = context.globals.theme === "dark";
  return (
    <div className={`${dark ? "dark " : ""}bg-background p-4 font-sans text-foreground`}>
      <Story />
    </div>
  );
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: {
      description: "表示",
      toolbar: {
        title: "表示",
        icon: "mirror",
        items: [
          { value: "light", title: "明るい" },
          { value: "dark", title: "暗い" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light",
  },
  parameters: {
    layout: "padded",
    controls: { expanded: true },
    backgrounds: { disable: true },
    a11y: {
      // axe の違反があれば、Storybook のテスト（Vitest）を落とす。
      test: "error",
    },
  },
};

export default preview;
