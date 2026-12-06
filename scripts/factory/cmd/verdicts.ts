import {
  APPROVAL_CHECK,
  pullfrogVerdicts,
  type ApprovalRun,
  type Verdict,
} from "../core/verdicts.ts";
import { REPO, get, getAll } from "./github.ts";

/**
 * PR の Pullfrog の判定（古い順。コミットごとに最新の 1 つ）。PR のコミットごとに、承認のチェック（pullfrog-approval）を読む。
 * 判定を付けたアプリが Pullfrog か・完了しているかは、core/verdicts.ts の pullfrogVerdicts が見る。
 */
export async function loadVerdicts(n: number): Promise<Verdict[]> {
  const commits = await getAll<{ sha: string }>(`/repos/${REPO}/pulls/${n}/commits`);
  const runs: ApprovalRun[] = [];
  for (const c of commits) {
    const { data } = await get<{ check_runs?: ApprovalRun[] }>(
      `/repos/${REPO}/commits/${c.sha}/check-runs?check_name=${APPROVAL_CHECK}&filter=all&per_page=100`,
    );
    runs.push(...(data.check_runs ?? []));
  }
  return pullfrogVerdicts(runs);
}
