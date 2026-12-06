import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api";
import { countOverdueTasks } from "@/lib/overdue";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json({ count: countOverdueTasks() });
}
