// 開いている claude/ の PR の読み取り（pick・precheck・relabel が使う）。

import { STALLED_LABELS } from "../core/labels.ts";
import type { PrInfo } from "../core/queue.ts";
import { isIssueBranch, isOwnClaudePr, type HeadRef } from "../core/repo.ts";
import { REPO, getAll, issueOf } from "./github.ts";
import { isStalled, loadOpen } from "./open-state.ts";

export async function loadOpenPrs(): Promise<PrInfo[]> {
  const prs = await getAll<{ number: number; head: HeadRef; labels?: { name: string }[] }>(
    `/repos/${REPO}/pulls?state=open`,
  );
  const mine = prs.filter((p) => isOwnClaudePr(p, REPO));
  await loadOpen(mine.map((p) => issueOf(p.head.ref)).filter((n) => Number.isInteger(n)));
  return Promise.all(
    mine.map(async (p) => ({
      number: p.number,
      headRef: p.head.ref,
      files: (await getAll<{ filename: string }>(`/repos/${REPO}/pulls/${p.number}/files`)).map(
        (f) => f.filename,
      ),
      stalled:
        (p.labels ?? []).some((l) => STALLED_LABELS.includes(l.name)) ||
        isStalled(issueOf(p.head.ref)),
    })),
  );
}

/** その Issue の実装の役のブランチ（誰のものでも）の、開いている PR の番号 */
export async function ownPr(n: number): Promise<number | null> {
  const prs = await getAll<{ number: number; head: HeadRef }>(`/repos/${REPO}/pulls?state=open`);
  return prs.find((p) => isOwnClaudePr(p, REPO) && isIssueBranch(p.head.ref, n))?.number ?? null;
}
