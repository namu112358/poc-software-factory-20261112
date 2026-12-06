import { NextResponse } from "next/server";

import { requireApiUser } from "@/lib/api";
import { countTasksByTag } from "@/lib/tag-count";

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json({ counts: countTasksByTag() });
}
