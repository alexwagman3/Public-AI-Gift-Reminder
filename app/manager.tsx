"use client";

import { useEffect, useState } from "react";
import type {
  Gift,
  Occasion,
  OccasionKind,
  Recipient,
  Relationship,
} from "@/src/db";

interface GiftIdea {
  idea: string;
  why: string;
}

const RELATIONSHIPS: Relationship[] = [
  "spouse",
  "partner",
  "kid",
  "parent",
  "sibling",
  "friend",
  "other",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export default function Manager({
  initialRecipients,
}: {
  initialRecipients: Recipient[];
}) {
  const [recipients, setRecipients] = useState<Recipient[]>(initialRecipients);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialRecipients[0]?.id ?? null,
  );

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Gift Reminder</h1>
        <p className="text-sm text-neutral-500">
          Daily check, emailed ideas 7 / 3 / 1 day before each occasion.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6">
        <aside className="space-y-4">
          <RecipientList
            recipients={recipients}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          <AddRecipientForm
            onCreated={(r) => {
              setRecipients((rs) => [...rs, r]);
              setSelectedId(r.id);
            }}
          />
        </aside>

        <section>
          {selectedId == null ? (
            <p className="text-neutral-500">
              Add a recipient on the left to get started.
            </p>
          ) : (
            <RecipientDetail
              key={selectedId}
              recipientId={selectedId}
              onChanged={(r) => {
                setRecipients((rs) => rs.map((x) => (x.id === r.id ? r : x)));
              }}
              onDeleted={(id) => {
                setRecipients((rs) => rs.filter((x) => x.id !== id));
                setSelectedId(null);
              }}
            />
          )}
        </section>
      </div>
    </main>
  );
}

function RecipientList({
  recipients,
  selectedId,
  onSelect,
}: {
  recipients: Recipient[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <ul className="space-y-1">
      {recipients.map((r) => (
        <li key={r.id}>
          <button
            onClick={() => onSelect(r.id)}
            className={`w-full text-left px-3 py-2 rounded border ${
              r.id === selectedId
                ? "border-neutral-900 dark:border-neutral-100"
                : "border-neutral-200 dark:border-neutral-800"
            }`}
          >
            <div className="font-medium">{r.name}</div>
            <div className="text-xs text-neutral-500">{r.relationship}</div>
          </button>
        </li>
      ))}
      {recipients.length === 0 && (
        <li className="text-sm text-neutral-500">No recipients yet.</li>
      )}
    </ul>
  );
}

function AddRecipientForm({
  onCreated,
}: {
  onCreated: (r: Recipient) => void;
}) {
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<Relationship>("friend");
  const [interests, setInterests] = useState("");
  const [budget, setBudget] = useState<string>("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { recipient } = await jsonFetch<{ recipient: Recipient }>(
        "/api/recipients",
        {
          method: "POST",
          body: JSON.stringify({
            name,
            relationship,
            interests,
            budget: budget ? Number(budget) : null,
            notify_email: email,
          }),
        },
      );
      onCreated(recipient);
      setName("");
      setInterests("");
      setBudget("");
      setEmail("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2 border border-neutral-200 dark:border-neutral-800 rounded p-3"
    >
      <div className="text-sm font-medium">Add recipient</div>
      <input
        className="w-full border rounded px-2 py-1 bg-transparent"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <select
        className="w-full border rounded px-2 py-1 bg-transparent"
        value={relationship}
        onChange={(e) => setRelationship(e.target.value as Relationship)}
      >
        {RELATIONSHIPS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <input
        className="w-full border rounded px-2 py-1 bg-transparent"
        placeholder="Interests (pottery, hiking, sci-fi…)"
        value={interests}
        onChange={(e) => setInterests(e.target.value)}
      />
      <input
        className="w-full border rounded px-2 py-1 bg-transparent"
        type="number"
        placeholder="Budget USD"
        value={budget}
        onChange={(e) => setBudget(e.target.value)}
      />
      <input
        className="w-full border rounded px-2 py-1 bg-transparent"
        type="email"
        placeholder="Notify email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <button
        disabled={busy}
        className="w-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded px-3 py-1.5 text-sm disabled:opacity-50"
      >
        {busy ? "Adding…" : "Add"}
      </button>
      {error && <div className="text-xs text-red-600">{error}</div>}
    </form>
  );
}

function RecipientDetail({
  recipientId,
  onChanged,
  onDeleted,
}: {
  recipientId: number;
  onChanged: (r: Recipient) => void;
  onDeleted: (id: number) => void;
}) {
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [ideas, setIdeas] = useState<GiftIdea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await jsonFetch<{
        recipient: Recipient;
        occasions: Occasion[];
        gifts: Gift[];
      }>(`/api/recipients/${recipientId}`);
      if (cancelled) return;
      setRecipient(data.recipient);
      setOccasions(data.occasions);
      setGifts(data.gifts);
    })();
    return () => {
      cancelled = true;
    };
  }, [recipientId]);

  if (!recipient) return <p className="text-neutral-500">Loading…</p>;

  async function suggest() {
    setBusy(true);
    setError(null);
    try {
      const { ideas } = await jsonFetch<{ ideas: GiftIdea[] }>(
        "/api/suggest",
        { method: "POST", body: JSON.stringify({ recipientId }) },
      );
      setIdeas(ideas);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveIdea(i: GiftIdea) {
    const { gift } = await jsonFetch<{ gift: Gift }>(
      `/api/recipients/${recipientId}/gifts`,
      { method: "POST", body: JSON.stringify(i) },
    );
    setGifts((gs) => [gift, ...gs]);
  }

  async function markGifted(g: Gift) {
    const { gift } = await jsonFetch<{ gift: Gift }>(
      `/api/recipients/${recipientId}/gifts/${g.id}`,
      { method: "PATCH" },
    );
    setGifts((gs) => gs.map((x) => (x.id === gift.id ? gift : x)));
  }

  async function removeGift(g: Gift) {
    await jsonFetch(`/api/recipients/${recipientId}/gifts/${g.id}`, {
      method: "DELETE",
    });
    setGifts((gs) => gs.filter((x) => x.id !== g.id));
  }

  async function removeOccasion(o: Occasion) {
    await jsonFetch(`/api/recipients/${recipientId}/occasions/${o.id}`, {
      method: "DELETE",
    });
    setOccasions((os) => os.filter((x) => x.id !== o.id));
  }

  async function deleteSelf() {
    if (!confirm(`Delete ${recipient!.name}? This removes all data.`)) return;
    await jsonFetch(`/api/recipients/${recipientId}`, { method: "DELETE" });
    onDeleted(recipientId);
  }

  return (
    <div className="space-y-6">
      <section className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{recipient.name}</h2>
          <p className="text-sm text-neutral-500">
            {recipient.relationship} · budget $
            {recipient.budget ?? "flexible"} · {recipient.notify_email}
          </p>
          {recipient.interests && (
            <p className="text-sm text-neutral-500 mt-1">
              Interests: {recipient.interests}
            </p>
          )}
        </div>
        <button
          onClick={deleteSelf}
          className="text-sm text-red-600 hover:underline"
        >
          Delete
        </button>
      </section>

      <section>
        <h3 className="text-sm font-medium mb-2">Occasions</h3>
        <ul className="space-y-1 mb-2">
          {occasions.map((o) => (
            <li
              key={o.id}
              className="flex items-center justify-between text-sm border rounded px-3 py-1.5"
            >
              <span>
                <strong>{o.kind.replace("_", " ")}</strong>
                {o.kind === "just_because"
                  ? ` · every ${WEEKDAYS[o.weekday ?? 0]}`
                  : ` · ${o.date}`}
              </span>
              <button
                onClick={() => removeOccasion(o)}
                className="text-xs text-neutral-500 hover:text-red-600"
              >
                Remove
              </button>
            </li>
          ))}
          {occasions.length === 0 && (
            <li className="text-sm text-neutral-500">No occasions yet.</li>
          )}
        </ul>
        <AddOccasionForm
          recipientId={recipientId}
          onCreated={(o) => setOccasions((os) => [...os, o])}
        />
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Gift ideas</h3>
          <button
            onClick={suggest}
            disabled={busy}
            className="text-sm bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded px-3 py-1 disabled:opacity-50"
          >
            {busy ? "Thinking…" : "Suggest 5 ideas"}
          </button>
        </div>
        {error && <div className="text-xs text-red-600 mb-2">{error}</div>}
        {ideas.length > 0 && (
          <ul className="space-y-2 mb-4">
            {ideas.map((i, idx) => (
              <li key={idx} className="border rounded p-3 text-sm">
                <div className="font-medium">{i.idea}</div>
                <div className="text-neutral-500 mt-0.5">{i.why}</div>
                <button
                  onClick={() => saveIdea(i)}
                  className="text-xs text-blue-600 hover:underline mt-1"
                >
                  Save to history
                </button>
              </li>
            ))}
          </ul>
        )}

        <h4 className="text-xs uppercase tracking-wide text-neutral-500 mb-1">
          History
        </h4>
        <ul className="space-y-1">
          {gifts.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between text-sm border rounded px-3 py-1.5"
            >
              <div>
                <span
                  className={g.gifted_at ? "line-through text-neutral-500" : ""}
                >
                  {g.idea}
                </span>
                {g.why && (
                  <span className="text-neutral-500"> — {g.why}</span>
                )}
              </div>
              <div className="flex gap-3 text-xs">
                {!g.gifted_at && (
                  <button
                    onClick={() => markGifted(g)}
                    className="text-green-700 hover:underline"
                  >
                    Mark gifted
                  </button>
                )}
                <button
                  onClick={() => removeGift(g)}
                  className="text-neutral-500 hover:text-red-600"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
          {gifts.length === 0 && (
            <li className="text-sm text-neutral-500">No history yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function AddOccasionForm({
  recipientId,
  onCreated,
}: {
  recipientId: number;
  onCreated: (o: Occasion) => void;
}) {
  const [kind, setKind] = useState<OccasionKind>("birthday");
  const [date, setDate] = useState("");
  const [weekday, setWeekday] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body =
        kind === "just_because" ? { kind, weekday } : { kind, date };
      const { occasion } = await jsonFetch<{ occasion: Occasion }>(
        `/api/recipients/${recipientId}/occasions`,
        { method: "POST", body: JSON.stringify(body) },
      );
      onCreated(occasion);
      setDate("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2 items-center">
      <select
        value={kind}
        onChange={(e) => setKind(e.target.value as OccasionKind)}
        className="border rounded px-2 py-1 bg-transparent text-sm"
      >
        <option value="birthday">birthday</option>
        <option value="anniversary">anniversary</option>
        <option value="just_because">just because (weekly)</option>
      </select>
      {kind === "just_because" ? (
        <select
          value={weekday}
          onChange={(e) => setWeekday(Number(e.target.value))}
          className="border rounded px-2 py-1 bg-transparent text-sm"
        >
          {WEEKDAYS.map((w, i) => (
            <option key={w} value={i}>
              {w}
            </option>
          ))}
        </select>
      ) : (
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className="border rounded px-2 py-1 bg-transparent text-sm"
        />
      )}
      <button
        disabled={busy}
        className="text-sm border rounded px-3 py-1 disabled:opacity-50"
      >
        Add occasion
      </button>
      {error && <div className="text-xs text-red-600 w-full">{error}</div>}
    </form>
  );
}
