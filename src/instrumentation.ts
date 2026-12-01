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
    // 送り先に利用者名・パスワード・問い合わせの部分があっても出さない。
    host = u.hostname.endsWith(".checklyhq.com") ? u.hostname : "(checklyhq.com ではない)";
    path = /^\/[a-z0-9/]*$/.test(u.pathname) && u.pathname.length < 20 ? u.pathname : "(長い・形が違う)";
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
      headersStartWithAuthorization: /^\s*authorization=/i.test(headers),
      headerValueLooksLikeOt: /^\s*authorization=ot_/i.test(headers),
      headersHaveQuotesOrSpaces: /["'\s]/.test(headers),
      protocol: process.env.OTEL_EXPORTER_OTLP_PROTOCOL ?? null,
      enabled: shouldSendTelemetry(process.env),
    }),
  );
  if (!shouldSendTelemetry(process.env)) return;
  process.env.OTEL_LOG_LEVEL = "debug";
  process.env.OTEL_EXPORTER_OTLP_ENDPOINT = endpoint.replace(/\/v1\/traces\/?$/, "");
  registerOTel({ serviceName: "poc-software-factory-20261112", traceSampler: checklyOnlySampler });
}
