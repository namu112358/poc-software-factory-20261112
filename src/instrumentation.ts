import { registerOTel } from "@vercel/otel";
import { checklyOnlySampler, shouldSendTelemetry } from "./lib/telemetry";

// [Checkly PoC・マージしない] 調べ用の出力。値は出さず、有無と形だけを出す。
export function register() {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? "";
  const headers = process.env.OTEL_EXPORTER_OTLP_HEADERS ?? "";
  let host = "(読めない)";
  let path = "";
  try {
    const u = new URL(endpoint);
    host = u.host;
    path = u.pathname;
  } catch {}
  console.log(
    "[otel-debug] register",
    JSON.stringify({
      runtime: process.env.NEXT_RUNTIME,
      vercelEnv: process.env.VERCEL_ENV,
      hasEndpoint: Boolean(endpoint),
      endpointHost: host,
      endpointPath: path,
      hasHeaders: Boolean(headers),
      headerKeys: headers.split(",").map((kv) => kv.split("=")[0].trim()),
      headerValueLooksLikeOt: /^\s*authorization=ot_/i.test(headers),
      protocol: process.env.OTEL_EXPORTER_OTLP_PROTOCOL ?? null,
      enabled: shouldSendTelemetry(process.env),
    }),
  );
  if (!shouldSendTelemetry(process.env)) return;
  process.env.OTEL_LOG_LEVEL = "debug";
  registerOTel({ serviceName: "poc-software-factory-20261112", traceSampler: checklyOnlySampler });
}
