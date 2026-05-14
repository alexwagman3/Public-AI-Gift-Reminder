import { NextResponse } from "next/server";
import { ensureSchema, getRecipient, listGifts } from "@/src/db";
import { suggestGifts } from "@/src/suggester";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    recipientId?: number;
  } | null;
  if (!body?.recipientId) {
    return NextResponse.json(
      { error: "recipientId is required" },
      { status: 400 },
    );
  }

  await ensureSchema();
  const recipient = await getRecipient(body.recipientId);
  if (!recipient) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const recent = await listGifts(recipient.id);

  try {
    const ideas = await suggestGifts({ recipient, recentGifts: recent });
    return NextResponse.json({ ideas });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 502 },
    );
  }
}
