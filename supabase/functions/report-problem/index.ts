// POST { cache_key, message } -> { ok: true }
// "Report a problem" button: saves the parent's correction so we can fix prompts and re-grade.

import { checkAppKey, cors, db, errorMessage, json } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const denied = checkAppKey(req);
  if (denied) return denied;
  try {
    const { cache_key, message } = await req.json();
    if (!cache_key || !message) return json({ error: "Missing cache_key or message" }, 400);
    const { error } = await db()
      .from("problem_reports")
      .insert({ cache_key, message: String(message).slice(0, 4000) });
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    return json({ error: errorMessage(e) }, 500);
  }
});
