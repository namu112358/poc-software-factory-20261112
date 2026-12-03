// `claim.ts heartbeat <役>`: 役が 1 回分を終えたことを、Checkly の Heartbeat のモニターへ知らせる（試している段階。docs/results/checkly-poc.md）。
// 知らせが決めた間隔のあいだ来なければ、Checkly の上で落ちた扱いになる（役が黙って止まったことに気づくため）。
// - 知らせ先の URL は、知っていればだれでも知らせを送れるので、リポジトリにも環境変数にも置かない。
//   毎回 Checkly の API（鍵は、クラウドの環境のプロキシが付ける）で、モニターの名前から引く。
// - 役の仕事を止めないため、どこで失敗しても例外にしない（sent: false と理由を返して、終了コード 0 で終える）。
//   知らせが届かなければ、Checkly の側で「来なかった」と分かる。
// - 出力に URL は出さない。

import { heartbeatMonitorFor, pickPingUrl } from "../core/heartbeat.ts";

const TIMEOUT_MS = 10_000;

export async function runHeartbeat(role: string | undefined) {
  const monitor = heartbeatMonitorFor(role);
  const account = process.env.CHECKLY_ACCOUNT_ID;
  if (!account)
    return { sent: false, monitor, reason: "環境変数 CHECKLY_ACCOUNT_ID が無い（何もしない）" };
  try {
    const list = await fetch("https://api.checklyhq.com/v1/checks?limit=100", {
      headers: {
        "X-Checkly-Account": account,
        // 本物の鍵は置かない。クラウドの環境のプロキシが、このホストへの要求に鍵を付ける。
        Authorization: `Bearer ${process.env.CHECKLY_API_KEY ?? "cu_dummy_replaced_by_proxy"}`,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!list.ok)
      return {
        sent: false,
        monitor,
        reason: `Checkly の一覧を読めなかった（状態 ${list.status}）`,
      };
    const url = pickPingUrl(await list.json(), monitor);
    if (!url) return { sent: false, monitor, reason: "Checkly に、このモニターの知らせ先が無い" };
    const ping = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return ping.ok
      ? { sent: true, monitor }
      : { sent: false, monitor, reason: `知らせが断られた（状態 ${ping.status}）` };
  } catch (e) {
    // 例外の文に URL が入ることがあるので、種類だけを返す。
    return {
      sent: false,
      monitor,
      reason: `知らせを送れなかった（${e instanceof Error ? e.name : "不明な誤り"}）`,
    };
  }
}
