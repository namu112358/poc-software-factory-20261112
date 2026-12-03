// `claim.ts heartbeat <役>` の、知らせ先の選び方（GitHub も Checkly も読まない純粋な関数）。

/** 役の名前と、Checkly の Heartbeat のモニターの名前（e2e/__checks__/factory.check.ts の 1 つ目の引数）の対応 */
export const HEARTBEAT_MONITORS: Record<string, string> = {
  patrol: "factory-patrol-heartbeat",
};

/** 知らせを送ってよいホスト。Checkly の一覧が返した URL でも、ここ以外へは送らない */
export const HEARTBEAT_PING_HOST = "ping.checklyhq.com";

/** 役の名前から、モニターの名前を引く。対応の無い役は例外 */
export function heartbeatMonitorFor(role: string | undefined): string {
  // 表に自分で持つ名前だけを引く（`__proto__` などの、どのオブジェクトにもある名前を役として通さない）。
  const id =
    role !== undefined && Object.hasOwn(HEARTBEAT_MONITORS, role)
      ? HEARTBEAT_MONITORS[role]
      : undefined;
  if (!id) {
    throw new Error(
      `知らせる役を指定する（${Object.keys(HEARTBEAT_MONITORS).join(" / ")}。例: node scripts/factory/claim.ts heartbeat patrol）`,
    );
  }
  return id;
}

/**
 * Checkly のチェックの一覧（GET /v1/checks の応答）から、モニターの知らせ先の URL を選ぶ。
 * 見つからない・Heartbeat でない・URL が https の決まったホストでないときは null（送らない）。
 */
export function pickPingUrl(checks: unknown, logicalId: string): string | null {
  if (!Array.isArray(checks)) return null;
  const monitor = (checks as (HeartbeatCheck | null)[]).find(
    (c) => c?.checkType === "HEARTBEAT" && c.logicalId === logicalId,
  );
  return allowedPingUrl(monitor?.heartbeat?.pingUrl);
}

type HeartbeatCheck = {
  checkType?: unknown;
  logicalId?: unknown;
  heartbeat?: { pingUrl?: unknown };
};

/** 知らせ先として使ってよい URL（https で、決まったホスト）ならそのまま返し、それ以外は null */
function allowedPingUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  return url.protocol === "https:" && url.host === HEARTBEAT_PING_HOST ? url.toString() : null;
}
