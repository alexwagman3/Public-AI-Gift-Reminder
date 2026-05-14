import { NextResponse } from "next/server";
import {
  ensureSchema,
  getRecipient,
  listAllOccasions,
  listGifts,
  markOccasionNotified,
  createGift,
} from "@/src/db";
import { occasionLabel, shouldNotify } from "@/src/lead-time";
import { sendReminderEmail } from "@/src/notifier";
import { suggestGifts } from "@/src/suggester";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // dev convenience; set CRON_SECRET in prod
  const header = req.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  await ensureSchema();
  const occasions = await listAllOccasions();
  const today = new Date();
  const sent: Array<{ recipient: string; occasion: string; daysOut: number }> =
    [];
  const errors: string[] = [];

  for (const occ of occasions) {
    const daysOut = shouldNotify(occ, today);
    if (daysOut == null) continue;

    const recipient = await getRecipient(occ.recipient_id);
    if (!recipient) continue;

    try {
      const recent = await listGifts(recipient.id);
      const label = occasionLabel(occ);
      const ideas = await suggestGifts({
        recipient,
        recentGifts: recent,
        occasionLabel: label,
      });

      await sendReminderEmail({
        to: recipient.notify_email,
        recipientName: recipient.name,
        occasionLabel: label,
        daysOut,
        ideas,
      });

      for (const i of ideas) {
        await createGift({
          recipient_id: recipient.id,
          idea: i.idea,
          why: i.why,
        });
      }

      await markOccasionNotified(occ.id, today.toISOString());
      sent.push({
        recipient: recipient.name,
        occasion: label,
        daysOut,
      });
    } catch (err) {
      errors.push(
        `${recipient.name} (${occasionLabel(occ)}): ${(err as Error).message}`,
      );
    }
  }

  return NextResponse.json({ ok: true, sent, errors });
}
