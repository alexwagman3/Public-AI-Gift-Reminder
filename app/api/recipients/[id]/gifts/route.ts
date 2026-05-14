import { NextResponse } from "next/server";
import { createGift, ensureSchema, listGifts } from "@/src/db";

export const runtime = "nodejs";

function parseId(id: string): number | null {
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const recipientId = parseId(params.id);
  if (recipientId == null)
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  const gifts = await listGifts(recipientId);
  return NextResponse.json({ gifts });
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const recipientId = parseId(params.id);
  if (recipientId == null)
    return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  const body = (await req.json().catch(() => null)) as {
    idea?: string;
    why?: string;
  } | null;
  if (!body?.idea) {
    return NextResponse.json({ error: "idea is required" }, { status: 400 });
  }
  const gift = await createGift({
    recipient_id: recipientId,
    idea: body.idea,
    why: body.why ?? null,
  });
  return NextResponse.json({ gift }, { status: 201 });
}
