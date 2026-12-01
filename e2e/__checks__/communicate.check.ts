import {
  Dashboard,
  Frequency,
  StatusPageV3,
  StatusPageV3AutomationRule,
  StatusPageV3Component,
  UrlAssertionBuilder,
  UrlMonitor,
} from "checkly/constructs";

// 監視の状態を、人に見せるためのもの（試している段階。docs/results/checkly-poc.md）。
// 対象は、タグ e2e の付いたチェック（checkly.config.ts が、タグを指定しないチェックすべてに付ける。
// タグを自分で指定したチェック（factory.check.ts）には付かない）。
const TAG = "e2e";
// 1 分おきの接続のモニターに付けるタグ。e2e を付けないのは、ステータスページで、
// 「画面が正しく出ない」（シナリオ）と「接続できない」（このモニター）を、別の部品に分けて知らせるため。
const UPTIME_TAG = "uptime";

// ダッシュボード: チェックの状態と、これまでの成否を並べて見せる。Checkly のアカウントを持つ人だけが見られる（非公開）。
new Dashboard("e2e-dashboard", {
  customUrl: "poc-software-factory-20261112",
  header: "タスク管理アプリの監視",
  description: "受入条件のシナリオを、本番に定期で当てた結果です。",
  tags: [TAG, UPTIME_TAG],
  isPrivate: true,
  sortByStatus: true,
});

// ステータスページ: 利用者に向けて、いま使えるかを見せる。だれでも見られる（公開）。
// いまのプラン（Trial）では、パスワードを掛けられない。出るのは、下の部品の名前と状態だけ。
const statusPage = new StatusPageV3("e2e-status-page", {
  name: "タスク管理アプリの稼働状況",
  url: "poc-software-factory-20261112",
  description: "タスク管理アプリ（PoC）が、いま使えるかをお知らせします。",
  // PoC のページなので、検索には出さない。
  allowIndexing: false,
});

const app = new StatusPageV3Component("e2e-status-app", {
  statusPage,
  name: "タスク管理アプリ",
  description: "ログイン、タスクの一覧、各画面の表示",
  displayOrder: 1,
});

// 本番の監視が落ちたら、ステータスページに障害の知らせを自動で出し、直ったら自動で閉じる。
new StatusPageV3AutomationRule("e2e-status-auto-incident", {
  statusPage,
  name: "本番の監視が落ちたら、障害の知らせを出す",
  tags: [TAG],
  firstUpdate: "タスク管理アプリの一部が、正しく表示されていない可能性があります。確認しています。",
  lastUpdate: "監視が通るようになりました。復旧しています。",
  components: [{ component: app, targetImpact: "PARTIAL_OUTAGE" }],
});

// 接続のモニター: 本番のログインの画面が開けるかを、1 分おきに見る。
// 本番のシナリオは 1 日 1 回なので、止まったことに早く気づくのは、こちらの役目。
// ブラウザを使わない（URL を 1 回読むだけ）ので、ブラウザのチェックの枠は使わない。
new UrlMonitor("e2e-uptime-login", {
  name: "アプリへの接続（1 分おき）",
  frequency: Frequency.EVERY_1M,
  tags: ["poc", UPTIME_TAG],
  request: {
    url: "https://poc-software-factory-20261112.vercel.app/login",
    assertions: [UrlAssertionBuilder.statusCode().lessThan(400)],
  },
});

const connection = new StatusPageV3Component("e2e-status-connection", {
  statusPage,
  name: "アプリへの接続",
  description: "ログインの画面が開けるか（1 分おきに確認）",
  displayOrder: 2,
});

// 接続のモニターが落ちたら、ステータスページに障害の知らせを自動で出し、直ったら自動で閉じる。
new StatusPageV3AutomationRule("e2e-status-auto-incident-uptime", {
  statusPage,
  name: "アプリへの接続が落ちたら、障害の知らせを出す",
  tags: [UPTIME_TAG],
  firstUpdate: "タスク管理アプリに、接続できない状態になっている可能性があります。確認しています。",
  lastUpdate: "接続できるようになりました。復旧しています。",
  components: [{ component: connection, targetImpact: "MAJOR_OUTAGE" }],
});

// メンテナンスの時間帯（MaintenanceWindow）は、確かめた後に消した。足すときは、時刻を日本時間で書く:
//   timezone: "Asia/Tokyo", startsAt: new Date("2026-12-01T12:00:00+09:00")
// 対象はタグで選ぶ。時間帯のあいだ、対象のチェックは動かない（docs/results/checkly-poc.md で確かめた）。
