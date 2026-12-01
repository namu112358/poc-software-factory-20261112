// アプリの側の記録（OpenTelemetry のトレース）で、どの要求を記録するかを決める。
// 記録するのは、Checkly のチェックから来た要求だけ。Checkly は、要求に tracestate: checkly=… を付ける。
// 利用者の要求は記録しない（送る量と、Checkly の枠を使わないため）。
import { trace, type Context } from "@opentelemetry/api";
import { SamplingDecision, type Sampler } from "@opentelemetry/sdk-trace-base";

export const checklyOnlySampler: Sampler = {
  shouldSample(context: Context) {
    const fromCheckly = trace.getSpan(context)?.spanContext().traceState?.get("checkly");
    return { decision: fromCheckly ? SamplingDecision.RECORD_AND_SAMPLED : SamplingDecision.NOT_RECORD };
  },
  toString() {
    return "ChecklyOnlySampler";
  },
};
