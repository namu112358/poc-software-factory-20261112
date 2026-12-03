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

// 送り先の末尾の /v1/traces を取り除く。
// Checkly の画面に出る送り先は /v1/traces で終わるが、送るライブラリ（@vercel/otel）は、
// OTEL_EXPORTER_OTLP_ENDPOINT に自分で /v1/traces を足す。そのまま渡すと二重になり、Checkly が 404 を返す
// （画面の値をそのまま Vercel に入れて、実際にこうなった。docs/results/checkly-poc.md）。
export function otlpBaseEndpoint(endpoint: string): string {
  return endpoint.replace(/\/v1\/traces\/?$/, "");
}

// 記録するのは、Checkly のチェックから来た要求だけ。Checkly は、要求に tracestate: checkly=… を付ける。
// それ以外の要求（プレビューを人が開いたときなど）は記録しない（送る量と、Checkly の枠を使わないため）。
export const checklyOnlySampler: Sampler = {
  shouldSample(context: Context) {
    const fromCheckly = trace.getSpan(context)?.spanContext().traceState?.get("checkly");
    return {
      decision: fromCheckly ? SamplingDecision.RECORD_AND_SAMPLED : SamplingDecision.NOT_RECORD,
    };
  },
  toString() {
    return "ChecklyOnlySampler";
  },
};
