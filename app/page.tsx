import { ensureSchema, listRecipients } from "@/src/db";
import Manager from "./manager";

export const dynamic = "force-dynamic";

export default async function Page() {
  await ensureSchema();
  const recipients = await listRecipients();
  return <Manager initialRecipients={recipients} />;
}
