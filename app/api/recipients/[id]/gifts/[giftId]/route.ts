import { NextResponse } from "next/server";
import { deleteGift, ensureSchema, markGifted } from "@/src/db";

export const runtime = "nodejs";

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function PATCH(
  _req: Request,
  { params }: { params: { id: string; giftId: string } },
) {
  const giftId = parseId(params.giftId);
  if (giftId == null)
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  const gift = await markGifted(giftId);
  if (!gift) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ gift });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string; giftId: string } },
) {
  const giftId = parseId(params.giftId);
  if (giftId == null)
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  await deleteGift(giftId);
  return NextResponse.json({ ok: true });
}
