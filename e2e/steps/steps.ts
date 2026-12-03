// Gherkin の文と、ブラウザの操作の対応。文は features/*.feature に、操作はここに書く。
import { expect, type Page } from "@playwright/test";
import { createBdd, type DataTable } from "playwright-bdd";

const { Given, When, Then, After } = createBdd();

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
  // URL は移っても、画面がエラーのことがある。ここで止めないと、後の手順が「リンクが無い」などの遠い理由で落ちる。
  await expect(
    page.getByTestId("header-user"),
    "ログインの後の画面（タスク一覧）が、エラーにならずに開く",
  ).toBeVisible();
});

When(
  "ユーザー ID {string} とパスワード {string} でログインする",
  async ({ page }, userId: string, password: string) => {
    await login(page, userId, password);
  },
);

When("ヘッダーの {string} を開く", async ({ page }, label: string) => {
  const link = page
    .getByRole("navigation", { name: "メインメニュー" })
    .getByRole("link", { name: label, exact: true });
  await expect(link, `ヘッダーに「${label}」のリンクがある`).toBeVisible();
  const href = await link.getAttribute("href");
  // 押した先の応答も見たいので、リンクの先を開く形で移る。
  const response = await page.goto(href ?? "");
  expect(response?.status(), `「${label}」の先（${href}）がエラーにならない`).toBeLessThan(400);
});

When(
  "タイトル {string} と期限 {string} を入れて作成する",
  async ({ page }, title: string, dueDate: string) => {
    await page.getByLabel("タイトル").fill(title);
    await page.getByLabel("期限").fill(dueDate);
    await page.getByRole("button", { name: "作成" }).click();
    // 作成できると、そのタスクの詳細へ移る。
    await expect(page, "作成の後は、作ったタスクの詳細へ移る").toHaveURL(/\/tasks\/\d+$/);
  },
);

Then("{string} の画面が開く", async ({ page }, heading: string) => {
  await expect(
    page.getByRole("heading", { level: 1, name: heading, exact: true }),
    `「${heading}」の画面が開く（見出しが出る）`,
  ).toBeVisible();
});

Then("ヘッダーに {string} と出る", async ({ page }, name: string) => {
  await expect(page.getByTestId("header-user"), `ヘッダーに「${name}」と出る`).toContainText(name);
});

Then("{string} と知らされる", async ({ page }, message: string) => {
  await expect(page.getByText(message), `「${message}」と知らされる`).toBeVisible();
});

Then("一覧の表に {string} の行がある", async ({ page }, title: string) => {
  // 同じ題名が画面の上の「あなたの対応が必要なもの」にも出るので、表の行の中で確かめる。
  await expect(
    page.getByTestId("task-row").filter({ hasText: title }).first(),
    `一覧の表に「${title}」の行がある`,
  ).toBeVisible();
});

// ---- タスク一覧の絞り込み・並べ替え（#316・#348） ----

// タスク一覧は、開いたときの条件を利用者ごとに覚える（URL に条件が無いと、覚えた条件で開く）。
// 前のシナリオの条件を引き継がないよう、「条件をすべて解除」と同じ先を開いて始める。
const RESET_VIEW_PATH = "/tasks?reset=1";

// @view-prefs の付いたシナリオは一覧の条件を変える。終わったら（落ちたときも）覚えた条件を消し、
// 同じ利用者でログインする人や、ほかのシナリオに条件を残さない。
After({ tags: "@view-prefs" }, async ({ page }) => {
  await page.goto(RESET_VIEW_PATH);
});

function filterForm(page: Page) {
  return page.getByRole("form", { name: "絞り込み" });
}

function taskRows(page: Page, title: string) {
  return page.getByTestId("task-row").filter({ hasText: title });
}

/** 日本時間の今日から days 日後の日付（YYYY-MM-DD）。アプリの「今日」も日本時間で決まる。 */
function dateFromTodayInJapan(days: number): string {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
  return new Date(Date.parse(today) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 「昨日」「今日」「明日」「7 日後」「3 日前」を、今日からの日数にする。 */
function daysFromToday(when: string): number {
  if (when === "今日") return 0;
  if (when === "昨日") return -1;
  if (when === "明日") return 1;
  const m = /^(\d+) 日(後|前)$/.exec(when);
  if (!m)
    throw new Error(`期限の書き方が分かりません: ${when}（今日・昨日・明日・N 日後・N 日前）`);
  return m[2] === "後" ? Number(m[1]) : -Number(m[1]);
}

/**
 * 期限を今日からの日数で決めたタスクの題名。題名に期限の日付を入れ、期限が同じなら同じ題名にする。
 * サーバーを止めずに日をまたいで動かしても、前の日に作った「今日」のタスクと取り違えない。
 */
function relativeTaskTitle(when: string): string {
  return `期限の絞り込みの確認（期限 ${dateFromTodayInJapan(daysFromToday(when))}）`;
}

async function exportedCsv(page: Page): Promise<string> {
  const href = await page.getByRole("link", { name: "CSV でダウンロード" }).getAttribute("href");
  expect(href, "「CSV でダウンロード」のリンクがある").toBeTruthy();
  // リンクの先を、ブラウザと同じログインのまま取り出す。
  const response = await page.request.get(href ?? "");
  expect(response.status(), `CSV（${href}）が取り出せる`).toBe(200);
  return response.text();
}

Given("条件を付けていないタスク一覧を開いている", async ({ page }) => {
  await page.goto(RESET_VIEW_PATH);
  await expect(
    page.getByRole("heading", { level: 1, name: "タスク一覧", exact: true }),
  ).toBeVisible();
});

Given("期限が {string} のタスクを作っている", async ({ page }, when: string) => {
  await page.goto("/tasks/new");
  await page.getByLabel("タイトル").fill(relativeTaskTitle(when));
  await page.getByLabel("期限").fill(dateFromTodayInJapan(daysFromToday(when)));
  await page.getByRole("button", { name: "作成" }).click();
  await expect(page, "作成の後は、作ったタスクの詳細へ移る").toHaveURL(/\/tasks\/\d+$/);
});

When("絞り込みの {string} で {string} を選ぶ", async ({ page }, label: string, option: string) => {
  await filterForm(page).getByLabel(label, { exact: true }).selectOption({ label: option });
});

When("絞り込む", async ({ page }) => {
  // 絞り込みはページを開き直す。開き直す前の表を確かめてしまわないよう、読み込みを待つ。
  await Promise.all([
    page.waitForEvent("load"),
    filterForm(page).getByRole("button", { name: "絞り込む" }).click(),
  ]);
});

When("タスク一覧を URL {string} で開く", async ({ page }, path: string) => {
  const response = await page.goto(path);
  expect(response?.status(), `${path} がエラーにならない`).toBeLessThan(400);
});

Then(
  "絞り込みの {string} の選択肢に {string} がある",
  async ({ page }, label: string, option: string) => {
    await expect(
      filterForm(page)
        .getByLabel(label, { exact: true })
        .getByRole("option", { name: option, exact: true }),
    ).toBeAttached();
  },
);

Then(
  "絞り込みの {string} で {string} が選ばれている",
  async ({ page }, label: string, option: string) => {
    await expect(
      filterForm(page).getByLabel(label, { exact: true }).locator("option:checked"),
    ).toHaveText(option);
  },
);

Then("ページの URL に {string} が付いている", async ({ page }, query: string) => {
  expect(new URL(page.url()).search.slice(1).split("&"), `URL（${page.url()}）のクエリ`).toContain(
    query,
  );
});

Then("一覧の表に {string} の行がない", async ({ page }, title: string) => {
  await expect(taskRows(page, title)).toHaveCount(0);
});

Then("一覧の表に、期限が {string} のタスクの行がある", async ({ page }, when: string) => {
  await expect(taskRows(page, relativeTaskTitle(when)).first()).toBeVisible();
});

Then("一覧の表に、期限が {string} のタスクの行がない", async ({ page }, when: string) => {
  await expect(taskRows(page, relativeTaskTitle(when))).toHaveCount(0);
});

Then("一覧の表に、上から次の順で行が並ぶ:", async ({ page }, table: DataTable) => {
  const expected = table.raw().map((row) => row[0]);
  await expect(taskRows(page, expected[0]).first()).toBeVisible();
  // 行の最初のリンクが題名。挙げた題名だけを、表に出た順に取り出して比べる（ほかの行が間にあってもよい）。
  const titles = await page
    .getByTestId("task-row")
    .evaluateAll((rows) => rows.map((row) => row.querySelector("a")?.textContent ?? ""));
  const shown = titles.filter(
    (title, i) => expected.includes(title) && titles.indexOf(title) === i,
  );
  expect(shown, "挙げたタスクの、表での並び").toEqual(expected);
});

Then("ダウンロードする CSV に {string} が入っている", async ({ page }, title: string) => {
  expect(await exportedCsv(page)).toContain(title);
});

Then("ダウンロードする CSV に {string} が入っていない", async ({ page }, title: string) => {
  expect(await exportedCsv(page)).not.toContain(title);
});

Then(
  "ダウンロードする CSV に、期限が {string} のタスクが入っている",
  async ({ page }, when: string) => {
    expect(await exportedCsv(page)).toContain(relativeTaskTitle(when));
  },
);

Then(
  "ダウンロードする CSV に、期限が {string} のタスクが入っていない",
  async ({ page }, when: string) => {
    expect(await exportedCsv(page)).not.toContain(relativeTaskTitle(when));
  },
);

// ---- 新しいタスクの優先度とメモ（#455） ----

When(
  "タイトル {string} と期限 {string}、優先度 {string}、メモ {string} を入れて作成する",
  async ({ page }, title: string, dueDate: string, priority: string, memo: string) => {
    await page.getByLabel("タイトル").fill(title);
    await page.getByLabel("期限").fill(dueDate);
    await page.getByLabel("優先度").selectOption({ label: priority });
    await page.getByLabel("メモ").fill(memo);
    await page.getByRole("button", { name: "作成" }).click();
    await expect(page, "作成の後は、作ったタスクの詳細へ移る").toHaveURL(/\/tasks\/\d+$/);
  },
);

Then("{string} の欄で {string} を選べる", async ({ page }, label: string, option: string) => {
  await expect(
    page.getByLabel(label, { exact: true }).getByRole("option", { name: option, exact: true }),
  ).toBeAttached();
});

Then("{string} の欄は {string} が選ばれている", async ({ page }, label: string, option: string) => {
  await expect(page.getByLabel(label, { exact: true }).locator("option:checked")).toHaveText(
    option,
  );
});

Then("{string} を書く欄が空である", async ({ page }, label: string) => {
  await expect(page.getByRole("textbox", { name: label, exact: true })).toHaveValue("");
});

Then("詳細の優先度に {string} と出る", async ({ page }, priority: string) => {
  await expect(page.getByTestId("task-priority")).toHaveText(priority);
});

Then("詳細のメモに {string} と出る", async ({ page }, memo: string) => {
  await expect(page.getByTestId("memo")).toHaveText(memo);
});
