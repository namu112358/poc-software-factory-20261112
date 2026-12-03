// 画面のアクセシビリティの検査（axe）。文は features/accessibility*.feature に書く。
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { createBdd } from "playwright-bdd";

const { Given, When, Then } = createBdd();

// 落とすのは、WCAG 2.1 の A・AA の違反だけ。axe の「勧め」（best-practice）は、落とす線にしない。
// 理由: 「勧め」は決まりではなく、axe の版が上がると増える。線にすると、画面を変えていない PR が落ちるようになる。
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const COLOR_SCHEMES: Record<string, "light" | "dark"> = { 明るい表示: "light", 暗い表示: "dark" };

Given("表示を {string} にしている", async ({ page }, name: string) => {
  const colorScheme = COLOR_SCHEMES[name];
  expect(
    colorScheme,
    `表示の名前は「明るい表示」か「暗い表示」（渡された値: ${name}）`,
  ).toBeDefined();
  // 画面の色は、OS の設定（prefers-color-scheme）に合わせて切り替わる。
  await page.emulateMedia({ colorScheme });
});

When("{string} の画面を開く", async ({ page }, path: string) => {
  const response = await page.goto(path);
  // エラーの画面を検査して「違反が無い」と通ってしまわないように、開けたことを先に確かめる。
  expect(response?.status(), `「${path}」がエラーにならずに開く`).toBeLessThan(400);
  await expect(
    page.getByRole("heading", { level: 1 }),
    `「${path}」の画面に見出しが出る`,
  ).toBeVisible();
});

When("タスク一覧の先頭のタスクを開く", async ({ page }) => {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  const detail = hrefs.find((href) => /^\/tasks\/\d+$/.test(href));
  expect(detail, "タスク一覧に、タスクの詳細へのリンクが 1 つはある").toBeDefined();
  const response = await page.goto(detail ?? "");
  expect(response?.status(), `タスクの詳細（${detail}）がエラーにならずに開く`).toBeLessThan(400);
  await expect(
    page.getByRole("heading", { level: 1 }),
    "タスクの詳細の画面に見出しが出る",
  ).toBeVisible();
});

// axe は、ラベルが無くても placeholder があれば「名前がある」と扱う（わざと違反を入れた PR で、見つからなかった）。
// placeholder は、書き始めると消える。何を入れる欄かが分からなくなるので、ラベル（か aria-label・aria-labelledby）を求める。
// 見るのは、読み上げに出る欄だけ（getByRole は、部品が内側に持つ隠した input を含めない）。
const FIELD_ROLES = [
  "textbox",
  "searchbox",
  "combobox",
  "spinbutton",
  "checkbox",
  "radio",
  "listbox",
  "slider",
  "switch",
] as const;

Then("どの欄にもラベルがある", async ({ page }) => {
  const unlabeled: string[] = [];
  for (const role of FIELD_ROLES) {
    for (const field of await page.getByRole(role).all()) {
      const info = await field.evaluate((node) => {
        const labels = (node as HTMLInputElement).labels;
        const named = (name: string) => Boolean(node.getAttribute(name)?.trim());
        return {
          labeled: (labels?.length ?? 0) > 0 || named("aria-label") || named("aria-labelledby"),
          html: node.outerHTML.slice(0, 200),
        };
      });
      if (!info.labeled) unlabeled.push(`${role}: ${info.html}`);
    }
  }
  expect(
    unlabeled,
    `${new URL(page.url()).pathname} に、ラベルの無い欄（placeholder だけの欄を含む）が無い`,
  ).toEqual([]);
});

Then("アクセシビリティの違反が無い", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  // 落ちたときに、どの決まりの違反が、どの要素に、なぜあるかを、そのまま読めるようにする。
  // 要素の場所（target）だけでは直せなかった（「p」とだけ出た）。要素の HTML と、axe の説明（色の差なら、
  // 文字と地の色・比率・要る比率）も出す。
  const violations = results.violations.flatMap((violation) =>
    violation.nodes.map((node) => {
      const why = (node.failureSummary ?? "")
        .replace(/^Fix (any|all) of the following:\s*/, "")
        .replace(/\s+/g, " ")
        .trim();
      return `${violation.id}（${violation.impact}）: ${violation.help} — ${node.target.join(" ")} — ${node.html.slice(0, 200)} — ${why}`;
    }),
  );
  expect(
    violations,
    `${new URL(page.url()).pathname} に、アクセシビリティの違反（WCAG 2.1 の A・AA）が無い`,
  ).toEqual([]);
});
