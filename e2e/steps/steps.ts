// Gherkin の文と、ブラウザの操作の対応。文は features/*.feature に、操作はここに書く。
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";

const { Given, When, Then } = createBdd();

async function login(page: Page, userId: string, password: string) {
  await page.getByLabel("ユーザー ID").fill(userId);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "ログイン" }).click();
}

Given("ログイン画面を開いている", async ({ page }) => {
  const response = await page.goto("/login");
  expect(response?.status(), "ログイン画面が開ける").toBeLessThan(400);
});

Given("{string} でログインしている", async ({ page }, userId: string) => {
  await page.goto("/login");
  // 初期ユーザーのパスワードは共通（docs/architecture.md）
  await login(page, userId, "password");
  await expect(page, "ログインの後はタスク一覧へ移る").toHaveURL(/\/tasks(\?|$)/);
});

When("ユーザー ID {string} とパスワード {string} でログインする", async ({ page }, userId: string, password: string) => {
  await login(page, userId, password);
});

When("ヘッダーの {string} を開く", async ({ page }, label: string) => {
  const link = page.getByRole("navigation", { name: "メインメニュー" }).getByRole("link", { name: label, exact: true });
  await expect(link, `ヘッダーに「${label}」のリンクがある`).toBeVisible();
  const href = await link.getAttribute("href");
  // 押した先の応答も見たいので、リンクの先を開く形で移る。
  const response = await page.goto(href ?? "");
  expect(response?.status(), `「${label}」の先（${href}）がエラーにならない`).toBeLessThan(400);
});

When("タイトル {string} と期限 {string} を入れて作成する", async ({ page }, title: string, dueDate: string) => {
  await page.getByLabel("タイトル").fill(title);
  await page.getByLabel("期限").fill(dueDate);
  await page.getByRole("button", { name: "作成" }).click();
  // 作成できると、そのタスクの詳細へ移る。
  await expect(page, "作成の後は、作ったタスクの詳細へ移る").toHaveURL(/\/tasks\/\d+$/);
});

Then("{string} の画面が開く", async ({ page }, heading: string) => {
  await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
});

Then("ヘッダーに {string} と出る", async ({ page }, name: string) => {
  await expect(page.getByTestId("header-user")).toContainText(name);
});

Then("{string} と知らされる", async ({ page }, message: string) => {
  await expect(page.getByText(message)).toBeVisible();
});

Then("一覧の表に {string} の行がある", async ({ page }, title: string) => {
  // 同じ題名が画面の上の「あなたの対応が必要なもの」にも出るので、表の行の中で確かめる。
  await expect(page.getByTestId("task-row").filter({ hasText: title }).first()).toBeVisible();
});
