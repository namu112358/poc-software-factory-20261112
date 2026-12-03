import { Badge } from "@ds/components/badge/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/components/table/table";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SESSION_COOKIE } from "@/lib/auth";
import { formatLastUsedAt, formatLoggedInAt, listDeviceSessions } from "@/lib/device-sessions";
import { acknowledgeAllLoginNotices } from "@/lib/login-notices";
import { formatPageTitle } from "@/lib/page-title";
import { requireUser } from "@/lib/session";

import { RevokeDeviceButton } from "./revoke";

export const metadata = { title: formatPageTitle("ログイン中の端末") };

export default async function SessionsPage() {
  await requireUser();
  const store = await cookies();
  const sessions = listDeviceSessions(store.get(SESSION_COOKIE)?.value);
  if (!sessions) redirect("/login");
  // この画面を開いたら、ほかの端末での新しいログインの知らせは確かめた扱いにする（#478）。
  acknowledgeAllLoginNotices(store.get(SESSION_COOKIE)?.value);
  return (
    <main id="main-content" tabIndex={-1}>
      <h1>ログイン中の端末</h1>
      <p>
        身に覚えのない端末があれば、その端末だけを切れます。切った端末では、もう一度ログインが必要になります。
      </p>
      <Table data-testid="device-sessions" aria-label="ログイン中の端末">
        <TableHeader>
          <TableRow>
            <TableHead>ログインした日時（日本時間）</TableHead>
            <TableHead>最後に使った日時（日本時間）</TableHead>
            <TableHead>端末の種類</TableHead>
            <TableHead>操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((s) => (
            <TableRow key={s.id} data-testid="device-session">
              <TableCell>{formatLoggedInAt(s.loggedInAt)}</TableCell>
              <TableCell>{formatLastUsedAt(s.lastUsedAt)}</TableCell>
              <TableCell>{s.device}</TableCell>
              <TableCell>
                {s.current ? (
                  <Badge variant="ok">
                    <strong>この端末</strong>
                  </Badge>
                ) : (
                  <RevokeDeviceButton deviceId={s.id} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </main>
  );
}
