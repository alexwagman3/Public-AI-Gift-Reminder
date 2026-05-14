import { NextResponse } from "next/server";
import {
  createOccasion,
  ensureSchema,
  listOccasions,
  type OccasionKind,
} from "@/src/db";

export const runtime = "nodejs";

const KINDS: OccasionKind[] = ["birthday", "anniversary", "just_because"];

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
  const occasions = await listOccasions(recipientId);
  return NextResponse.json({ occasions });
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
    kind?: string;
    date?: string;
    weekday?: number;
  } | null;

  if (!body?.kind || !KINDS.includes(body.kind as OccasionKind)) {
    return NextResponse.json(
      { error: `kind must be one of ${KINDS.join(", ")}` },
      { status: 400 },
    );
  }
  const kind = body.kind as OccasionKind;

  if (kind === "just_because") {
    if (
      body.weekday == null ||
      !Number.isInteger(body.weekday) ||
      body.weekday < 0 ||
      body.weekday > 6
    ) {
      return NextResponse.json(
        { error: "weekday (0-6) is required for just_because" },
        { status: 400 },
      );
    }
  } else {
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      return NextResponse.json(
        { error: "date (YYYY-MM-DD) is required" },
        { status: 400 },
      );
    }
  }

  const occasion = await createOccasion({
    recipient_id: recipientId,
    kind,
    date: kind === "just_because" ? null : body.date,
    weekday: kind === "just_because" ? body.weekday : null,
  });
  return NextResponse.json({ occasion }, { status: 201 });
}
