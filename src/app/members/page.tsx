import { Table, TableBody, TableHead, TableHeader, TableRow } from "@ds/components/table/table";

import { showAddMemberControl } from "@/lib/member-create";
import { listMemberWorkload, sortMembersByOverdue } from "@/lib/members";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";
import { isCoordinator } from "@/lib/users";

import { AddMemberForm } from "./add-member-form";
import { MemberRow } from "./member-row";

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
          {members.map((m) => (
            <MemberRow key={m.id} member={m} viewer={viewer} />
          ))}
        </TableBody>
      </Table>
      {showAddMemberControl(viewer) && <AddMemberForm />}
    </main>
  );
}
