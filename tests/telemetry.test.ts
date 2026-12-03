import assert from "node:assert/strict";
import { test } from "node:test";

import { ROOT_CONTEXT, SpanKind, TraceFlags, createTraceState, trace } from "@opentelemetry/api";
import { SamplingDecision } from "@opentelemetry/sdk-trace-base";

import { checklyOnlySampler, otlpBaseEndpoint, shouldSendTelemetry } from "../src/lib/telemetry.ts";

test("送り先の末尾の /v1/traces は取り除く（ライブラリが足すので、二重にしない）", () => {
  assert.equal(
    otlpBaseEndpoint("https://otel.example.test/v1/traces"),
    "https://otel.example.test",
  );
  assert.equal(
    otlpBaseEndpoint("https://otel.example.test/v1/traces/"),
    "https://otel.example.test",
  );
  // 末尾に無ければ、そのまま。
  assert.equal(otlpBaseEndpoint("https://otel.example.test"), "https://otel.example.test");
  assert.equal(
    otlpBaseEndpoint("https://otel.example.test/v1/traces/other"),
    "https://otel.example.test/v1/traces/other",
  );
});

test("記録を送るのは、Vercel のプレビューで、送り先が設定されているときだけ", () => {
  const endpoint = "https://otel.example.test";
  assert.equal(
    shouldSendTelemetry({ VERCEL_ENV: "preview", OTEL_EXPORTER_OTLP_ENDPOINT: endpoint }),
    true,
  );
  // 本番はだれでも開けるので、送り先が設定されていても送らない。
  assert.equal(
    shouldSendTelemetry({ VERCEL_ENV: "production", OTEL_EXPORTER_OTLP_ENDPOINT: endpoint }),
    false,
  );
  // 手元・CI（VERCEL_ENV が無い）と、送り先が無いプレビューでは送らない。
  assert.equal(shouldSendTelemetry({ OTEL_EXPORTER_OTLP_ENDPOINT: endpoint }), false);
  assert.equal(shouldSendTelemetry({ VERCEL_ENV: "preview" }), false);
  assert.equal(
    shouldSendTelemetry({ VERCEL_ENV: "preview", OTEL_EXPORTER_OTLP_ENDPOINT: "" }),
    false,
  );
});

// 要求に付いてきた tracestate を持つ、親の文脈を作る。
function contextWith(traceState: string | undefined) {
  return trace.setSpanContext(ROOT_CONTEXT, {
    traceId: "0af7651916cd43dd8448eb211c80319c",
    spanId: "b7ad6b7169203331",
    traceFlags: TraceFlags.SAMPLED,
    isRemote: true,
    traceState: traceState === undefined ? undefined : createTraceState(traceState),
  });
}

function decide(context: ReturnType<typeof contextWith>) {
  return checklyOnlySampler.shouldSample(
    context,
    "0af7651916cd43dd8448eb211c80319c",
    "GET /tasks",
    SpanKind.SERVER,
    {},
    [],
  ).decision;
}

test("Checkly のチェックから来た要求（tracestate に checkly がある）は、記録する", () => {
  assert.equal(decide(contextWith("checkly=true")), SamplingDecision.RECORD_AND_SAMPLED);
  assert.equal(decide(contextWith("other=1,checkly=true")), SamplingDecision.RECORD_AND_SAMPLED);
});

test("利用者の要求（tracestate に checkly が無い・親の文脈が無い）は、記録しない", () => {
  assert.equal(decide(contextWith("other=1")), SamplingDecision.NOT_RECORD);
  assert.equal(decide(contextWith(undefined)), SamplingDecision.NOT_RECORD);
  assert.equal(decide(ROOT_CONTEXT), SamplingDecision.NOT_RECORD);
});
