import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api";
import { countTasksByPriority } from "@/lib/priority-count";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json(countTasksByPriority());
}
