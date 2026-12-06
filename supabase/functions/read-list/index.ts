// POST { image_base64?: string, media_type?: "image/jpeg"|"image/png", text?: string }
// -> ReadResult: every book found, split, spell-fixed, and matched to a real book record.
// The photo is only used for this request; it is never stored.

import { checkAppKey, cors, errorMessage, json } from "../_shared/http.ts";
import { runClaude, extractJson } from "../_shared/claude.ts";
import { READ_LIST_SYSTEM } from "../_shared/prompts.ts";
import { READ_JSON_SCHEMA, type ReadItem, type ReadResult } from "../_shared/list-schema.ts";
import { mapLimit, matchBook } from "../_shared/match.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const denied = checkAppKey(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const content: any[] = [];
    if (body.image_base64) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: body.media_type ?? "image/jpeg", data: body.image_base64 },
      });
      content.push({ type: "text", text: "Find every book in this photo." });
    } else if (typeof body.text === "string" && body.text.trim()) {
      content.push({ type: "text", text: `The parent typed this list:\n\n${body.text.slice(0, 20000)}` });
    } else {
      return json({ error: "Send a photo or some text." }, 400);
    }

    const msg = await runClaude({
      max_tokens: 32000,
      system: READ_LIST_SYSTEM,
      thinking: { type: "adaptive" },
      output_config: { effort: "high", format: { type: "json_schema", schema: READ_JSON_SCHEMA } },
      messages: [{ role: "user", content }],
    });
    const parsed = extractJson<{ input_type: ReadResult["input_type"]; items: ReadItem[]; unreadable_notes: string[] }>(
      msg,
    );

    // Match books (not junk) to a real record so the parent sees covers and corrected titles.
    const items = await mapLimit(parsed.items, 3, async (item) => {
      const shouldMatch = item.kind === "book" || item.kind === "handwritten_suggestion";
      const match = shouldMatch ? await matchBook(item.title, item.author) : null;
      return { ...item, match };
    });

    const result: ReadResult = { input_type: parsed.input_type, items, unreadable_notes: parsed.unreadable_notes };
    return json(result);
  } catch (e) {
    console.error(e);
    return json({ error: errorMessage(e) }, 500);
  }
});
