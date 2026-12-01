// アプリの側の記録（OpenTelemetry のトレース）を、送るかどうか・どの要求を記録するかを決める。
import { trace, type Context } from "@opentelemetry/api";
import { SamplingDecision, type Sampler } from "@opentelemetry/sdk-trace-base";

// 送るのは、Vercel のプレビューで、送り先が設定されているときだけ。
// - プレビューは Vercel の保護の内側にあり、保護を通す値を持つもの（Checkly のチェック）しか届かない。
// - 本番では送らない。下の「Checkly から来た」の目印（tracestate）は、だれでも付けられるので、
//   だれでも開ける本番で信じると、外から記録を作らせて Checkly の枠を使わせることができてしまう。
// - 手元・CI は、送り先を設定しないので送らない。
export function shouldSendTelemetry(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "preview" && Boolean(env.OTEL_EXPORTER_OTLP_ENDPOINT);
}

// 記録するのは、Checkly のチェックから来た要求だけ。Checkly は、要求に tracestate: checkly=… を付ける。
// それ以外の要求（プレビューを人が開いたときなど）は記録しない（送る量と、Checkly の枠を使わないため）。
export const checklyOnlySampler: Sampler = {
  shouldSample(context: Context, _traceId?: string, spanName?: string) {
    const parent = trace.getSpan(context)?.spanContext();
    const fromCheckly = parent?.traceState?.get("checkly");
    // [Checkly PoC・マージしない] 調べ用の出力。
    if (!parent || parent.isRemote) {
      console.log(
        "[otel-debug] sample",
        JSON.stringify({ spanName, hasParent: Boolean(parent), remote: parent?.isRemote ?? null, hasTraceState: Boolean(parent?.traceState), tracestateKeys: parent?.traceState?.serialize().split(",").map((kv) => kv.split("=")[0]) ?? null, fromCheckly: Boolean(fromCheckly) }),
      );
    }
    return { decision: fromCheckly ? SamplingDecision.RECORD_AND_SAMPLED : SamplingDecision.NOT_RECORD };
  },
  toString() {
    return "ChecklyOnlySampler";
  },
};
