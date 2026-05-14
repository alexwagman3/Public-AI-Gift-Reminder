import {
  createOccasion,
  createRecipient,
  ensureSchema,
  listRecipients,
} from "../src/db";

async function main() {
  await ensureSchema();
  const existing = await listRecipients();
  if (existing.length > 0) {
    console.log(`Skipping seed: ${existing.length} recipient(s) already exist.`);
    return;
  }

  const jane = await createRecipient({
    name: "Jane Doe",
    relationship: "partner",
    interests: "pottery, hiking, indie bookstores",
    budget: 100,
    notify_email: "you@example.com",
  });
  await createOccasion({
    recipient_id: jane.id,
    kind: "anniversary",
    date: "2020-06-14",
  });
  await createOccasion({
    recipient_id: jane.id,
    kind: "birthday",
    date: "1992-03-22",
  });
  await createOccasion({
    recipient_id: jane.id,
    kind: "just_because",
    weekday: 5, // Friday
  });

  const dad = await createRecipient({
    name: "Sam Example",
    relationship: "parent",
    interests: "woodworking, jazz, espresso",
    budget: 75,
    notify_email: "you@example.com",
  });
  await createOccasion({
    recipient_id: dad.id,
    kind: "birthday",
    date: "1958-11-02",
  });

  console.log("Seeded placeholder recipients. Edit them in the UI.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
