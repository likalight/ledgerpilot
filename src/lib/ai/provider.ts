// AI provider abstraction. If ANTHROPIC_API_KEY is set, calls the Anthropic
// Messages API; otherwise returns null and callers fall back to deterministic
// mock logic so the whole app works offline.
// TODO(production): add OpenAI-compatible provider behind the same interface.

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function aiComplete(
  system: string,
  user: string,
  maxTokens = 1500
): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5",
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.content?.find(
      (b: { type: string }) => b.type === "text"
    )?.text;
    return typeof text === "string" ? text : null;
  } catch {
    return null;
  }
}

/** Extract the first JSON object from an LLM response. */
export function parseJsonBlock<T>(raw: string): T | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
