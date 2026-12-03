// CI の待ちの 1 回分の判定（`claim.ts ci-wait`）。

export type CiWaitResult =
  | "success"
  | "failure"
  | "conflict"
  | "head-changed"
  | "timeout"
  | "error";
export type CiWaitState = { sha: string | null; deadlineMs: number; failures: number }; // sha: 待ち始めの head（最初の読み取りで決まる）
/** 1 回の読み取り。ok が false のときは読めなかった回（ネットワーク）。appCheck は head の app-check（まだ無ければ null） */
export type CiWaitRead = {
  ok: boolean;
  sha?: string;
  appCheck?: { status: string; conclusion: string | null } | null;
  mergeable?: boolean | null;
};
export const CI_WAIT_MAX_FAILURES = 5;

type CiWaitDone = {
  done: true;
  result: CiWaitResult;
  conclusion: string | null;
  sha: string | null;
};
type CiWaitStep = { done: false; state: CiWaitState } | CiWaitDone;

/** 待ちの終わり（result と、分かっていれば app-check の conclusion） */
function finish(
  sha: string | null,
  result: CiWaitResult,
  conclusion: string | null = null,
): CiWaitDone {
  return { done: true, result, conclusion, sha };
}

/** 読めなかった回: 続けて 5 回なら error、時間切れなら timeout、どちらでもなければ失敗を数えて続ける */
function stepAfterFailedRead(state: CiWaitState, now: number): CiWaitStep {
  const failures = state.failures + 1;
  if (failures >= CI_WAIT_MAX_FAILURES) return finish(state.sha, "error");
  return now >= state.deadlineMs
    ? finish(state.sha, "timeout")
    : { done: false, state: { ...state, failures } };
}

/** 待ち始めの head と、今の head が違うか（待ち始めがまだ決まっていなければ false） */
function headChanged(state: CiWaitState, read: CiWaitRead): boolean {
  return state.sha !== null && read.sha !== state.sha;
}

/**
 * CI の待ち（implement.md の 4.・fix.md の 5.）の 1 回分の判定。終わりなら result を、続けるなら次の state を返す。
 * 順: 読み取りの失敗 5 回 → error / head が変わった → head-changed / app-check が終わった → success・failure / mergeable が false → conflict
 * （null は計算中なので待つ）/ 時間切れ → timeout。時間切れの回の読み取りが「最後の読み直し」なので、終わっていれば上の結果が先に出る。
 */
export function ciWaitStep(state: CiWaitState, read: CiWaitRead, now: number): CiWaitStep {
  if (!read.ok) return stepAfterFailedRead(state, now);
  const sha = state.sha ?? read.sha ?? null; // 待ち始めの head（最初の読み取りで決まる）
  if (headChanged(state, read)) return finish(state.sha, "head-changed");
  if (read.appCheck?.status === "completed") {
    const conclusion = read.appCheck.conclusion;
    return finish(sha, conclusion === "success" ? "success" : "failure", conclusion);
  }
  if (read.mergeable === false) return finish(sha, "conflict");
  if (now >= state.deadlineMs) return finish(sha, "timeout");
  return { done: false, state: { ...state, failures: 0, sha } };
}
