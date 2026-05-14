import { NextResponse } from "next/server";
import {
  createRecipient,
  ensureSchema,
  listRecipients,
  type Relationship,
} from "@/src/db";

export const runtime = "nodejs";

const RELATIONSHIPS: Relationship[] = [
  "spouse",
  "partner",
  "kid",
  "parent",
  "sibling",
  "friend",
  "other",
];

export async function GET() {
  await ensureSchema();
  const recipients = await listRecipients();
  return NextResponse.json({ recipients });
}

export async function POST(req: Request) {
  await ensureSchema();
  const body = (await req.json().catch(() => null)) as {
    name?: string;
    relationship?: string;
    interests?: string;
    budget?: number | null;
    notify_email?: string;
  } | null;

  if (!body?.name || !body.relationship || !body.notify_email) {
    return NextResponse.json(
      { error: "name, relationship, and notify_email are required" },
      { status: 400 },
    );
  }
  if (!RELATIONSHIPS.includes(body.relationship as Relationship)) {
    return NextResponse.json(
      { error: `relationship must be one of ${RELATIONSHIPS.join(", ")}` },
      { status: 400 },
    );
  }

  const recipient = await createRecipient({
    name: body.name,
    relationship: body.relationship as Relationship,
    interests: body.interests ?? "",
    budget: body.budget ?? null,
    notify_email: body.notify_email,
  });
  return NextResponse.json({ recipient }, { status: 201 });
}
