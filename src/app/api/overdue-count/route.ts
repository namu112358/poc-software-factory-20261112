import { NextResponse } from "next/server";

import { countOverdueTasks } from "@/lib/overdue";

export async function GET() {
  return NextResponse.json({ count: countOverdueTasks() });
}
