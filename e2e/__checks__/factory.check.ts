import { HeartbeatMonitor } from "checkly/constructs";

// 定期の仕事が、黙って止まっていないかを見る（試している段階。docs/results/checkly-poc.md）。
// ほかのチェックと向きが逆で、Checkly が見に行くのではなく、仕事の側が、動くたびに Checkly へ知らせる。
// 決めた間隔と猶予のあいだに知らせが来なければ、落ちた扱いになる。
//
// 知らせ先の URL は、反映の後に Checkly が発行する。知っていればだれでも知らせを送れるので、コードには書かない。
//
// タグは、本番の監視（e2e）と分ける。e2e を付けると、止まったときに、利用者に向けたステータスページに
// 障害の知らせが出てしまう（アプリは動いているのに）。
const TAGS = ["poc", "factory"];

// レビューの結果の見直し（.github/workflows/factory-review-status.yml）の、定期の起動。
// 止まると、起動のイベントを取りこぼした PR が、マージの列に入らないまま残る。
// 設定は 15 分ごとだが、GitHub Actions の定期の起動は大きく間引かれる（2026-11-29〜12-01 は 5〜14 時間に 1 回）。
// 15 分で見ると常に落ちた扱いになるので、「1 日に 1 回も来ない」（完全に止まった）ときだけ落とす。
// 知らせ先の URL は、GitHub Actions の秘密の値（CHECKLY_HEARTBEAT_REVIEW_STATUS_URL）に置く。
new HeartbeatMonitor("factory-review-status-heartbeat", {
  name: "レビューの結果の見直しが動いているか（1 日に 1 回は来る）",
  period: 1,
  periodUnit: "days",
  grace: 2,
  graceUnit: "hours",
  tags: TAGS,
});

// 巡回の役（.claude/routines/patrol.md。1 時間ごとの Routine）。
// 止まると、捨てられたイベント・途中で止まったセッションを拾う仕組みごと止まり、だれも気づかない。
// 巡回が最後に `node scripts/factory/claim.ts heartbeat patrol` で知らせる。知らせ先の URL は、
// そのコマンドが毎回 Checkly の API で、このモニターの名前（下の 1 つ目の引数）から引く。名前を変えるときは、
// scripts/factory/core/heartbeat.ts の対応も変える。
new HeartbeatMonitor("factory-patrol-heartbeat", {
  name: "巡回の役が動いているか（1 時間ごと）",
  period: 1,
  periodUnit: "hours",
  // 巡回の 1 回分は、数分〜十数分かかる。1 回の遅れでは落とさず、1 回まるごと抜けたら落とす。
  grace: 30,
  graceUnit: "minutes",
  tags: TAGS,
});
