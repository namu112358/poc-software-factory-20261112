import {
  Dashboard,
  Frequency,
  MaintenanceWindow,
  StatusPageV3,
  StatusPageV3AutomationRule,
  StatusPageV3Component,
  UrlAssertionBuilder,
  UrlMonitor,
} from "checkly/constructs";

// 監視の状態を、人に見せるためのもの（試している段階。docs/results/checkly-poc.md）。
// 対象は、タグ e2e の付いたチェック（checkly.config.ts が、このプロジェクトのチェックすべてに付ける）。
const TAG = "e2e";

// ダッシュボード: チェックの状態と、これまでの成否を並べて見せる。Checkly のアカウントを持つ人だけが見られる（非公開）。
new Dashboard("e2e-dashboard", {
  customUrl: "poc-software-factory-20261112",
  header: "タスク管理アプリの監視",
  description: "受入条件のシナリオを、本番に定期で当てた結果です。",
  tags: [TAG],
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

// メンテナンスの時間帯: この間は、対象のチェックを動かさず、知らせも出さない。
// 確かめのための 1 回だけの時間帯。確かめた後に消す。
// 時刻は日本時間（Asia/Tokyo）で書く。Checkly の画面でも日本時間の時間帯として扱われる。
new MaintenanceWindow("e2e-maintenance-poc", {
  name: "確かめ用のメンテナンス（PoC）",
  tags: [TAG],
  timezone: "Asia/Tokyo",
  startsAt: new Date("2026-12-01T12:00:00+09:00"),
  endsAt: new Date("2026-12-01T13:00:00+09:00"),
});

// 確かめ用のモニター（一時的。確かめた後に消す）。本番のログインの画面が開けるかを、5 分おきに見る。
// 本番のシナリオは 1 日 1 回なので、メンテナンスの時間帯のあいだに実行が止まるかを、これで見る。
// ブラウザを使わないので、ブラウザのチェックの枠は使わない。
new UrlMonitor("e2e-poc-probe", {
  name: "確かめ用のモニター（PoC）",
  frequency: Frequency.EVERY_5M,
  request: {
    url: "https://poc-software-factory-20261112.vercel.app/login",
    assertions: [UrlAssertionBuilder.statusCode().lessThan(400)],
  },
});
