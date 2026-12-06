import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api";
import { countUnestimatedTasks } from "@/lib/unestimated-count";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json({ count: countUnestimatedTasks() });
}
