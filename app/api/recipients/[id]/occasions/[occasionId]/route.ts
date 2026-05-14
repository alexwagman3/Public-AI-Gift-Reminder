import { NextResponse } from "next/server";
import { deleteOccasion, ensureSchema } from "@/src/db";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string; occasionId: string } },
) {
  const occasionId = Number(params.occasionId);
  if (!Number.isFinite(occasionId) || occasionId <= 0) {
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  }
  await ensureSchema();
  await deleteOccasion(occasionId);
  return NextResponse.json({ ok: true });
}
