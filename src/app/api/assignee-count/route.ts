import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api";
import { countTasksByAssignee } from "@/lib/assignee-count";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json({ counts: countTasksByAssignee() });
}
