// Factory の判定の本体は、サブコマンドごとのファイル（core/）に分けた。このファイルは、これまでの import（tests/ など）が動くよう、分けた先から名前を挙げて re-export するだけ。
// 判定を直すときは core/ の該当ファイルを直す。ここには足さない（別のサブコマンドを直す PR どうしが衝突しないようにするため）。
// 決まりの説明は scripts/factory/README.md。
// core/ に export を足したら、ここにも名前を足す（`export *` は、読み込むモジュールが見えなくなるので使わない）。

export {
  LABEL,
  OLD_LABEL_NAMES,
  normalizeLabel,
  START_LABELS,
  STALLED_LABELS,
  NOT_STARTABLE_LABELS,
  START_MARK_RE,
} from "./core/labels.ts";
export { TRUSTED_ASSOCIATIONS, type HeadRef, isOwnClaudePr, isOwnHead } from "./core/repo.ts";
export { READY_EVENTS_PER_HOUR_BUDGET, readyBudget } from "./core/budget.ts";
export { type StalledCommit, sameCommit } from "./core/commits.ts";
export { stalledComment } from "./core/marks.ts";
export {
  WIP_LIMIT,
  type Comment,
  type IssueInfo,
  type PrInfo,
  type Wait,
  splitFiles,
  parseTouch,
  parseQueued,
  latestTouch,
  latestQueued,
  waitingSince,
  waitOrder,
  waitsOn,
  bodyDeps,
  dependencies,
  makeIsStalled,
  hardDeps,
  blockingDeps,
  makeCurrentFilesOf,
  makeIsActive,
  queueHeads,
  plannedFiles,
  overlap,
  queuedComment,
  isUrgentFix,
} from "./core/queue.ts";
export {
  type Decision,
  precheck,
  type Actions,
  precheckActions,
  errorActions,
} from "./core/precheck.ts";
export { pick } from "./core/pick.ts";
export { handledByOthers } from "./core/handled.ts";
export { relabelTargets } from "./core/relabel.ts";
export {
  type CheckState,
  REQUIRED_CHECKS,
  CI_CHECKS,
  combineChecks,
  ciCheck,
} from "./core/checks.ts";
export { mergeCheck } from "./core/merge-check.ts";
export { GATE_PATHS, touchesGate, reviewStatus, reviewedStatus } from "./core/review-status.ts";
export {
  type StalledPr,
  type StalledIssue,
  type StalledAction,
  stalledLoadPlan,
  stalledActions,
} from "./core/stalled.ts";
export {
  RISK_FILES,
  type GateReview,
  type GateInput,
  type GateResult,
  settleMergeable,
  gateDecision,
} from "./core/gate.ts";
export {
  type CiWaitResult,
  type CiWaitState,
  type CiWaitRead,
  CI_WAIT_MAX_FAILURES,
  ciWaitStep,
} from "./core/ci-wait.ts";
export { sessionIdFromUrl } from "./core/session.ts";
export { parseRestPath } from "./core/rest-get.ts";
export { WRITE_OPS, type WriteInput, type WriteRequest, planWrite } from "./core/rest-write.ts";
export { WAIT_MAX_SECONDS, parseWaitSeconds } from "./core/wait.ts";
export {
  HEARTBEAT_MONITORS,
  HEARTBEAT_PING_HOST,
  heartbeatMonitorFor,
  pickPingUrl,
} from "./core/heartbeat.ts";
