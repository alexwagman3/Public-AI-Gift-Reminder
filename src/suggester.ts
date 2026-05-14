import type { Gift, Recipient } from "./db";

export interface GiftIdea {
  idea: string;
  why: string;
}

interface SuggestInput {
  recipient: Recipient;
  recentGifts: Gift[];
  occasionLabel?: string;
}

/**
 * Calls an OpenAI-compatible Chat Completions endpoint. Works with OpenAI,
 * DeepSeek, Together, Groq, and anything else that speaks the same protocol —
 * point `LLM_BASE_URL` at the right place.
 */
export async function suggestGifts(input: SuggestInput): Promise<GiftIdea[]> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error("LLM_API_KEY is not set");
  }
  const baseUrl = (
    process.env.LLM_BASE_URL ?? "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

  const { recipient, recentGifts, occasionLabel } = input;
  const recent = recentGifts
    .filter((g) => g.gifted_at)
    .map((g) => `- ${g.idea}`)
    .join("\n");

  const userPrompt = [
    `Suggest 5 thoughtful gift ideas for the following person.`,
    ``,
    `Name: ${recipient.name}`,
    `Relationship: ${recipient.relationship}`,
    `Interests: ${recipient.interests || "(unspecified)"}`,
    `Budget (USD): ${recipient.budget ?? "flexible"}`,
    occasionLabel ? `Occasion: ${occasionLabel}` : ``,
    recent ? `Already given previously (DO NOT REPEAT):\n${recent}` : ``,
    ``,
    `Respond as strict JSON: {"ideas": [{"idea": "...", "why": "one sentence"}, ...]}.`,
    `Five ideas. Concrete, not generic. Keep "why" to a single sentence.`,
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      temperature: 0.8,
      messages: [
        {
          role: "system",
          content:
            "You are a thoughtful gift-giving assistant. You output strict JSON only.",
        },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM request failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content ?? "{}";

  let parsed: { ideas?: GiftIdea[] };
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`LLM returned non-JSON content: ${content.slice(0, 200)}`);
  }

  const ideas = (parsed.ideas ?? [])
    .filter((i) => i && typeof i.idea === "string")
    .slice(0, 5)
    .map((i) => ({ idea: i.idea.trim(), why: (i.why ?? "").trim() }));

  if (ideas.length === 0) {
    throw new Error("LLM returned no usable ideas");
  }
  return ideas;
}
