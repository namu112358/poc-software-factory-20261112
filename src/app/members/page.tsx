import { Badge } from "@ds/components/badge/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";

import { formatMonthDay } from "@/lib/absence";
import { showAddMemberControl } from "@/lib/member-create";
import { roleControlFor, roleLabel } from "@/lib/member-role";
import { showSuspensionControl } from "@/lib/member-suspension";
import {
  TEMPORARY_PASSWORD_PENDING_LABEL,
  showReissueControl,
} from "@/lib/member-temporary-password";
import { listMemberWorkload, sortMembersByOverdue } from "@/lib/members";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";
import { VISIBLE_TASK_LIMIT, memberMoreHref, splitVisible } from "@/lib/task-overflow";
import { isCoordinator } from "@/lib/users";

import { AddMemberForm } from "./add-member-form";
import { RoleButton } from "./role-button";
import { SuspensionButton } from "./suspension-button";
import { TemporaryPasswordButton } from "./temporary-password-button";

export const metadata = { title: formatPageTitle("メンバー一覧") };

export default async function MembersPage() {
  const user = await requireUser();
  const viewer = { id: user.id, isCoordinator: isCoordinator(user.id) };
  const members = sortMembersByOverdue(listMemberWorkload());

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>メンバー一覧</h1>
      <Table aria-label="メンバー一覧" className="mb-6">
        <TableHeader>
          <TableRow>
            <TableHead>名前</TableHead>
            <TableHead>休み</TableHead>
            <TableHead align="right">未完了のタスク数</TableHead>
            <TableHead>未完了のタスク</TableHead>
            <TableHead>ログイン</TableHead>
            <TableHead>役割</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => {
            const { shown, hiddenCount } = splitVisible(m.tasks, VISIBLE_TASK_LIMIT);
            const roleTo = roleControlFor(viewer, m);
            return (
              <TableRow
                key={m.id}
                data-testid="member-row"
                tone={m.overdueCount > 0 ? "err" : undefined}
                className={m.overdueCount > 0 ? "font-semibold" : undefined}
              >
                <TableCell className="align-top">
                  {m.name}
                  {m.overdueCount > 0 && (
                    <>
                      {" "}
                      <Badge variant="err" data-testid="member-overdue-flag">
                        期限切れあり（{m.overdueCount} 件）
                      </Badge>
                    </>
                  )}
                </TableCell>
                <TableCell className="align-top" data-testid="member-leave">
                  {m.leaveUntil ? `休み中（${formatMonthDay(m.leaveUntil)} まで）` : "—"}
                </TableCell>
                <TableCell className="align-top" align="right" data-testid="member-open-count">
                  {m.openCount}
                </TableCell>
                <TableCell className="align-top">
                  {m.tasks.length === 0 ? (
                    "なし"
                  ) : (
                    <ul className="m-0 pl-5">
                      {shown.map((t) => (
                        <li key={t.id}>
                          <a href={`/tasks/${t.id}`} title={t.title}>
                            {t.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {hiddenCount > 0 && (
                    <>
                      <a href={memberMoreHref(m.id)} data-testid="member-more">
                        ほか {hiddenCount} 件
                      </a>
                      <small className="text-xs text-muted">
                        （リンク先は、完了したタスクも含めた {m.name} さんの担当の一覧です）
                      </small>
                    </>
                  )}
                </TableCell>
                <TableCell className="align-top" data-testid="member-login">
                  {m.suspended ? "停止中" : "利用中"}
                  {m.mustChangePassword && (
                    <>
                      {"、"}
                      <span data-testid="member-temporary-password-pending">
                        {TEMPORARY_PASSWORD_PENDING_LABEL}
                      </span>
                    </>
                  )}
                  {(showSuspensionControl(viewer, m.id) || showReissueControl(viewer, m)) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-normal">
                      {showSuspensionControl(viewer, m.id) && (
                        <SuspensionButton memberId={m.id} name={m.name} suspended={m.suspended} />
                      )}
                      {showReissueControl(viewer, m) && (
                        <TemporaryPasswordButton memberId={m.id} name={m.name} />
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell className="align-top" data-testid="member-role">
                  {roleLabel(m.role)}
                  {roleTo && (
                    <div className="mt-1 font-normal">
                      <RoleButton
                        memberId={m.id}
                        name={m.name}
                        to={roleTo}
                        self={m.id === viewer.id}
                      />
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {showAddMemberControl(viewer) && <AddMemberForm />}
    </main>
  );
}
