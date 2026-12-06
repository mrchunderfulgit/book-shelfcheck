import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";

// Claude Opus 5.5 for both reading photos and grading. Change here to try a cheaper model (e.g. "claude-sonnet-5-5").
export const MODEL = Deno.env.get("SHELFCHECK_MODEL") ?? "claude-opus-5-5";

let client: Anthropic | null = null;
export function claude(): Anthropic {
  if (!client) {
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY secret is not set in Supabase");
    client = new Anthropic({ apiKey });
  }
  return client;
}

type BetaParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

/**
 * Streams one request and returns the final message. Handles:
 * - pause_turn (server-side web search loop hit its limit): resend and let it resume
 * - refusal: surfaced as an error the app can show
 * Server-side fallback is on, so if a safety classifier declines a request, the API retries on a fallback model.
 */
export async function runClaude(params: Omit<BetaParams, "model" | "betas" | "fallbacks">): Promise<BetaMessage> {
  const messages = [...params.messages];
  let container: string | undefined;
  for (let i = 0; i < 6; i++) {
    const stream = claude().beta.messages.stream({
      ...params,
      model: MODEL,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages,
      ...(container ? { container } : {}),
    });
    const msg = await stream.finalMessage();
    if (msg.container?.id) container = msg.container.id;
    if (msg.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: msg.content as Anthropic.Beta.Messages.BetaContentBlockParam[] });
      continue;
    }
    if (msg.stop_reason === "refusal") {
      throw new Error("The AI declined to analyze this request.");
    }
    return msg;
  }
  throw new Error("The AI research took too many steps. Try again.");
}

/** Joins the text of the final answer and pulls out the JSON object. */
export function extractJson<T>(msg: BetaMessage): T {
  const texts = msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text);
  // With web search, the final JSON is the last text run; try the last block first, then everything joined.
  const candidates = [texts[texts.length - 1] ?? "", texts.join("")];
  for (const t of candidates) {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(t.slice(start, end + 1)) as T;
      } catch {
        // try next candidate
      }
    }
  }
  if (msg.stop_reason === "max_tokens") throw new Error("The AI answer was cut off. Try again.");
  throw new Error("The AI answer was not valid JSON.");
}

/** URLs the web search actually returned, as a backup list of sources. */
export function searchedUrls(msg: BetaMessage): { title: string; url: string }[] {
  const out: { title: string; url: string }[] = [];
  for (const b of msg.content) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content) {
        if (r.type === "web_search_result") out.push({ title: r.title, url: r.url });
      }
    }
  }
  return out;
}
