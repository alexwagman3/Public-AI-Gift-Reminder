import { NextResponse } from "next/server";
import {
  deleteRecipient,
  ensureSchema,
  getRecipient,
  listGifts,
  listOccasions,
  updateRecipient,
} from "@/src/db";

export const runtime = "nodejs";

function parseId(id: string): number | null {
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  const recipient = await getRecipient(id);
  if (!recipient)
    return NextResponse.json({ error: "not found" }, { status: 404 });
  const [occasions, gifts] = await Promise.all([
    listOccasions(id),
    listGifts(id),
  ]);
  return NextResponse.json({ recipient, occasions, gifts });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const recipient = await updateRecipient(id, body);
  if (!recipient)
    return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ recipient });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "bad id" }, { status: 400 });
  await ensureSchema();
  await deleteRecipient(id);
  return NextResponse.json({ ok: true });
}
