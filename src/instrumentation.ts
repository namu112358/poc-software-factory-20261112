// アプリの側の記録（OpenTelemetry のトレース）を、Checkly へ送る（試している段階。docs/results/checkly-poc.md）。
// Checkly のテストが落ちたときに、サーバーの中で何が起きたかを、テストの結果と並べて見るため。
//
// - 送り先とキーは、環境変数（OTEL_EXPORTER_OTLP_ENDPOINT・OTEL_EXPORTER_OTLP_HEADERS）で渡す。
//   キーは Vercel の環境変数（Preview）にだけ置き、コードには書かない。
// - 送るのは Vercel のプレビューだけで、記録するのは Checkly のチェックから来た要求だけ（src/lib/telemetry.ts）。
import { registerOTel } from "@vercel/otel";

import { checklyOnlySampler, otlpBaseEndpoint, shouldSendTelemetry } from "./lib/telemetry";

export function register() {
  if (!shouldSendTelemetry(process.env)) return;
  // 送るライブラリは、送り先を環境変数から読む。読む前に、末尾の /v1/traces を取り除いておく。
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT = otlpBaseEndpoint(
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "",
  );
  registerOTel({
    serviceName: "poc-software-factory-20261112",
    traceSampler: checklyOnlySampler,
  });
}
