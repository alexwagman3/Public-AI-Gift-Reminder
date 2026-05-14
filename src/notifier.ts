import { Resend } from "resend";
import type { GiftIdea } from "./suggester";

interface ReminderEmail {
  to: string;
  recipientName: string;
  occasionLabel: string;
  daysOut: number;
  ideas: GiftIdea[];
}

function escape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHtml(p: ReminderEmail): string {
  const when =
    p.daysOut === 0
      ? "today"
      : p.daysOut === 1
        ? "tomorrow"
        : `in ${p.daysOut} days`;

  const list = p.ideas
    .map(
      (i) =>
        `<li style="margin:0 0 12px 0"><strong>${escape(i.idea)}</strong><br/><span style="color:#555">${escape(i.why)}</span></li>`,
    )
    .join("");

  return `<!doctype html>
<html><body style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111">
  <h1 style="font-size:20px;margin:0 0 8px">${escape(p.recipientName)}'s ${escape(p.occasionLabel)} is ${when}.</h1>
  <p style="color:#555;margin:0 0 16px">A few ideas to consider:</p>
  <ol style="padding-left:20px;margin:0 0 24px">${list}</ol>
  <p style="color:#777;font-size:13px;margin:0">Sent by your self-hosted Gift Reminder. Reply or visit the app to mark any of these as gifted so they don't repeat next year.</p>
</body></html>`;
}

function renderText(p: ReminderEmail): string {
  const when =
    p.daysOut === 0
      ? "today"
      : p.daysOut === 1
        ? "tomorrow"
        : `in ${p.daysOut} days`;
  const lines = p.ideas.map((i, idx) => `${idx + 1}. ${i.idea}\n   ${i.why}`);
  return [
    `${p.recipientName}'s ${p.occasionLabel} is ${when}.`,
    ``,
    `A few ideas to consider:`,
    ``,
    ...lines,
    ``,
    `Sent by your self-hosted Gift Reminder.`,
  ].join("\n");
}

export async function sendReminderEmail(p: ReminderEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and RESEND_FROM must be set");
  }

  const resend = new Resend(apiKey);
  const when =
    p.daysOut === 0
      ? "today"
      : p.daysOut === 1
        ? "tomorrow"
        : `in ${p.daysOut} days`;

  const result = await resend.emails.send({
    from,
    to: p.to,
    subject: `${p.recipientName}'s ${p.occasionLabel} is ${when}`,
    html: renderHtml(p),
    text: renderText(p),
  });

  if (result.error) {
    throw new Error(`Resend error: ${result.error.message ?? "unknown"}`);
  }
}
