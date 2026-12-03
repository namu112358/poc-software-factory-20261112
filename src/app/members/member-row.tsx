// メンバーの一覧の 1 行。取りまとめる人には、ログインの停止・仮のパスワードの出し直し・役割の変更のボタンも出す。
import { Badge } from "@ds/components/badge/badge";
import { TableCell, TableRow } from "@ds/components/table/table";

import { formatMonthDay } from "@/lib/absence";
import { roleControlFor, roleLabel } from "@/lib/member-role";
import { showSuspensionControl } from "@/lib/member-suspension";
import {
  TEMPORARY_PASSWORD_PENDING_LABEL,
  showReissueControl,
} from "@/lib/member-temporary-password";
import type { MemberRow as Member } from "@/lib/members";
import { VISIBLE_TASK_LIMIT, memberMoreHref, splitVisible } from "@/lib/task-overflow";

import { RoleButton } from "./role-button";
import { SuspensionButton } from "./suspension-button";
import { TemporaryPasswordButton } from "./temporary-password-button";

/** 一覧を見ている人（ボタンを出すかどうかを決めるのに使う） */
export type MemberViewer = { id: string; isCoordinator: boolean };

/** 未完了のタスクの欄。多いときは先頭だけを出し、残りは一覧へのリンクにする */
function MemberTasksCell({ member }: { member: Member }) {
  const { shown, hiddenCount } = splitVisible(member.tasks, VISIBLE_TASK_LIMIT);
  return (
    <TableCell className="align-top">
      {member.tasks.length === 0 ? (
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
          <a href={memberMoreHref(member.id)} data-testid="member-more">
            ほか {hiddenCount} 件
          </a>
          <small className="text-xs text-muted">
            （リンク先は、完了したタスクも含めた {member.name} さんの担当の一覧です）
          </small>
        </>
      )}
    </TableCell>
  );
}

/** ログインの欄。利用中か停止中かと、仮のパスワードのままかを出す */
function MemberLoginCell({ member, viewer }: { member: Member; viewer: MemberViewer }) {
  const canSuspend = showSuspensionControl(viewer, member.id);
  const canReissue = showReissueControl(viewer, member);
  return (
    <TableCell className="align-top" data-testid="member-login">
      {member.suspended ? "停止中" : "利用中"}
      {member.mustChangePassword && (
        <>
          {"、"}
          <span data-testid="member-temporary-password-pending">
            {TEMPORARY_PASSWORD_PENDING_LABEL}
          </span>
        </>
      )}
      {(canSuspend || canReissue) && (
        <div className="mt-1 flex flex-wrap items-center gap-2 font-normal">
          {canSuspend && (
            <SuspensionButton
              memberId={member.id}
              name={member.name}
              suspended={member.suspended}
            />
          )}
          {canReissue && <TemporaryPasswordButton memberId={member.id} name={member.name} />}
        </div>
      )}
    </TableCell>
  );
}

/** 役割の欄。変えられるときは、変えるボタンも出す */
function MemberRoleCell({ member, viewer }: { member: Member; viewer: MemberViewer }) {
  const roleTo = roleControlFor(viewer, member);
  return (
    <TableCell className="align-top" data-testid="member-role">
      {roleLabel(member.role)}
      {roleTo && (
        <div className="mt-1 font-normal">
          <RoleButton
            memberId={member.id}
            name={member.name}
            to={roleTo}
            self={member.id === viewer.id}
          />
        </div>
      )}
    </TableCell>
  );
}

/** メンバーの 1 行。期限切れのタスクがある人は目立たせる */
export function MemberRow({ member, viewer }: { member: Member; viewer: MemberViewer }) {
  const hasOverdue = member.overdueCount > 0;
  return (
    <TableRow
      data-testid="member-row"
      tone={hasOverdue ? "err" : undefined}
      className={hasOverdue ? "font-semibold" : undefined}
    >
      <TableCell className="align-top">
        {member.name}
        {hasOverdue && (
          <>
            {" "}
            <Badge variant="err" data-testid="member-overdue-flag">
              期限切れあり（{member.overdueCount} 件）
            </Badge>
          </>
        )}
      </TableCell>
      <TableCell className="align-top" data-testid="member-leave">
        {member.leaveUntil ? `休み中（${formatMonthDay(member.leaveUntil)} まで）` : "—"}
      </TableCell>
      <TableCell className="align-top" align="right" data-testid="member-open-count">
        {member.openCount}
      </TableCell>
      <MemberTasksCell member={member} />
      <MemberLoginCell member={member} viewer={viewer} />
      <MemberRoleCell member={member} viewer={viewer} />
    </TableRow>
  );
}
