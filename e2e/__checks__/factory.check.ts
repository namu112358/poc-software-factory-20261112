import { HeartbeatMonitor } from "checkly/constructs";

// 定期の仕事が、黙って止まっていないかを見る（試している段階。docs/results/checkly-poc.md）。
// ほかのチェックと向きが逆で、Checkly が見に行くのではなく、仕事の側が、動くたびに Checkly へ知らせる。
// 決めた間隔と猶予のあいだに知らせが来なければ、落ちた扱いになる。
//
// 対象は、レビューの結果の見直し（.github/workflows/factory-review-status.yml。15 分ごと）。
// 止まると、レビューを通った PR が、マージの列に入らないまま残る。
// 知らせ先の URL は、反映の後に Checkly が発行する。知っていればだれでも知らせを送れるので、
// コードには書かず、GitHub Actions の秘密の値に置く。
//
// タグは、本番の監視（e2e）と分ける。e2e を付けると、止まったときに、利用者に向けたステータスページに
// 障害の知らせが出てしまう（アプリは動いているのに）。
new HeartbeatMonitor("factory-review-status-heartbeat", {
  name: "レビューの結果の見直しが動いているか（15 分ごと）",
  period: 15,
  periodUnit: "minutes",
  // GitHub Actions の定期の起動は、混んでいると遅れる。遅れただけで落ちた扱いにしないための猶予。
  grace: 15,
  graceUnit: "minutes",
  tags: ["poc", "factory"],
});
