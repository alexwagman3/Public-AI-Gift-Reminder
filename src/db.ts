import { createClient, type Client, type InValue } from "@libsql/client";

export type Relationship =
  | "spouse"
  | "partner"
  | "kid"
  | "parent"
  | "sibling"
  | "friend"
  | "other";

export type OccasionKind = "birthday" | "anniversary" | "just_because";

export interface Recipient {
  id: number;
  name: string;
  relationship: Relationship;
  interests: string;
  budget: number | null;
  notify_email: string;
  created_at: string;
}

export interface Occasion {
  id: number;
  recipient_id: number;
  kind: OccasionKind;
  /** ISO date YYYY-MM-DD for birthday/anniversary; null for just_because. */
  date: string | null;
  /** 0 (Sun) - 6 (Sat) for just_because weekly nudge; null otherwise. */
  weekday: number | null;
  last_notified_at: string | null;
}

export interface Gift {
  id: number;
  recipient_id: number;
  idea: string;
  why: string | null;
  gifted_at: string | null;
  created_at: string;
}

let client: Client | null = null;

export function getDb(): Client {
  if (client) return client;

  const url = process.env.DATABASE_URL ?? "file:./gifts.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN;

  client = createClient({ url, authToken });
  return client;
}

export async function ensureSchema(): Promise<void> {
  const db = getDb();
  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS recipients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        relationship TEXT NOT NULL,
        interests TEXT NOT NULL DEFAULT '',
        budget INTEGER,
        notify_email TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS occasions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipient_id INTEGER NOT NULL REFERENCES recipients(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        date TEXT,
        weekday INTEGER,
        last_notified_at TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS gifts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipient_id INTEGER NOT NULL REFERENCES recipients(id) ON DELETE CASCADE,
        idea TEXT NOT NULL,
        why TEXT,
        gifted_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE INDEX IF NOT EXISTS idx_occasions_recipient ON occasions(recipient_id)`,
      `CREATE INDEX IF NOT EXISTS idx_gifts_recipient ON gifts(recipient_id)`,
    ],
    "write",
  );
}

type Row = Record<string, InValue>;

function asRecipient(row: Row): Recipient {
  return {
    id: Number(row.id),
    name: String(row.name),
    relationship: String(row.relationship) as Relationship,
    interests: String(row.interests ?? ""),
    budget: row.budget == null ? null : Number(row.budget),
    notify_email: String(row.notify_email),
    created_at: String(row.created_at),
  };
}

function asOccasion(row: Row): Occasion {
  return {
    id: Number(row.id),
    recipient_id: Number(row.recipient_id),
    kind: String(row.kind) as OccasionKind,
    date: row.date == null ? null : String(row.date),
    weekday: row.weekday == null ? null : Number(row.weekday),
    last_notified_at:
      row.last_notified_at == null ? null : String(row.last_notified_at),
  };
}

function asGift(row: Row): Gift {
  return {
    id: Number(row.id),
    recipient_id: Number(row.recipient_id),
    idea: String(row.idea),
    why: row.why == null ? null : String(row.why),
    gifted_at: row.gifted_at == null ? null : String(row.gifted_at),
    created_at: String(row.created_at),
  };
}

// --- Recipients ---

export async function listRecipients(): Promise<Recipient[]> {
  const db = getDb();
  const rs = await db.execute("SELECT * FROM recipients ORDER BY name");
  return rs.rows.map((r) => asRecipient(r as Row));
}

export async function getRecipient(id: number): Promise<Recipient | null> {
  const db = getDb();
  const rs = await db.execute({
    sql: "SELECT * FROM recipients WHERE id = ?",
    args: [id],
  });
  const row = rs.rows[0];
  return row ? asRecipient(row as Row) : null;
}

export async function createRecipient(input: {
  name: string;
  relationship: Relationship;
  interests?: string;
  budget?: number | null;
  notify_email: string;
}): Promise<Recipient> {
  const db = getDb();
  const rs = await db.execute({
    sql: `INSERT INTO recipients (name, relationship, interests, budget, notify_email)
          VALUES (?, ?, ?, ?, ?) RETURNING *`,
    args: [
      input.name,
      input.relationship,
      input.interests ?? "",
      input.budget ?? null,
      input.notify_email,
    ],
  });
  return asRecipient(rs.rows[0] as Row);
}

export async function updateRecipient(
  id: number,
  patch: Partial<{
    name: string;
    relationship: Relationship;
    interests: string;
    budget: number | null;
    notify_email: string;
  }>,
): Promise<Recipient | null> {
  const fields = Object.keys(patch) as (keyof typeof patch)[];
  if (fields.length === 0) return getRecipient(id);
  const db = getDb();
  const sets = fields.map((f) => `${f} = ?`).join(", ");
  const args = fields.map((f) => (patch[f] ?? null) as InValue);
  args.push(id);
  const rs = await db.execute({
    sql: `UPDATE recipients SET ${sets} WHERE id = ? RETURNING *`,
    args,
  });
  const row = rs.rows[0];
  return row ? asRecipient(row as Row) : null;
}

export async function deleteRecipient(id: number): Promise<void> {
  const db = getDb();
  await db.execute({ sql: "DELETE FROM recipients WHERE id = ?", args: [id] });
}

// --- Occasions ---

export async function listOccasions(recipientId: number): Promise<Occasion[]> {
  const db = getDb();
  const rs = await db.execute({
    sql: "SELECT * FROM occasions WHERE recipient_id = ? ORDER BY kind",
    args: [recipientId],
  });
  return rs.rows.map((r) => asOccasion(r as Row));
}

export async function listAllOccasions(): Promise<Occasion[]> {
  const db = getDb();
  const rs = await db.execute("SELECT * FROM occasions");
  return rs.rows.map((r) => asOccasion(r as Row));
}

export async function createOccasion(input: {
  recipient_id: number;
  kind: OccasionKind;
  date?: string | null;
  weekday?: number | null;
}): Promise<Occasion> {
  const db = getDb();
  const rs = await db.execute({
    sql: `INSERT INTO occasions (recipient_id, kind, date, weekday)
          VALUES (?, ?, ?, ?) RETURNING *`,
    args: [
      input.recipient_id,
      input.kind,
      input.date ?? null,
      input.weekday ?? null,
    ],
  });
  return asOccasion(rs.rows[0] as Row);
}

export async function deleteOccasion(id: number): Promise<void> {
  const db = getDb();
  await db.execute({ sql: "DELETE FROM occasions WHERE id = ?", args: [id] });
}

export async function markOccasionNotified(
  id: number,
  iso: string,
): Promise<void> {
  const db = getDb();
  await db.execute({
    sql: "UPDATE occasions SET last_notified_at = ? WHERE id = ?",
    args: [iso, id],
  });
}

// --- Gifts ---

export async function listGifts(recipientId: number): Promise<Gift[]> {
  const db = getDb();
  const rs = await db.execute({
    sql: "SELECT * FROM gifts WHERE recipient_id = ? ORDER BY created_at DESC",
    args: [recipientId],
  });
  return rs.rows.map((r) => asGift(r as Row));
}

export async function createGift(input: {
  recipient_id: number;
  idea: string;
  why?: string | null;
}): Promise<Gift> {
  const db = getDb();
  const rs = await db.execute({
    sql: `INSERT INTO gifts (recipient_id, idea, why)
          VALUES (?, ?, ?) RETURNING *`,
    args: [input.recipient_id, input.idea, input.why ?? null],
  });
  return asGift(rs.rows[0] as Row);
}

export async function markGifted(id: number): Promise<Gift | null> {
  const db = getDb();
  const rs = await db.execute({
    sql: `UPDATE gifts SET gifted_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING *`,
    args: [id],
  });
  const row = rs.rows[0];
  return row ? asGift(row as Row) : null;
}

export async function deleteGift(id: number): Promise<void> {
  const db = getDb();
  await db.execute({ sql: "DELETE FROM gifts WHERE id = ?", args: [id] });
}
