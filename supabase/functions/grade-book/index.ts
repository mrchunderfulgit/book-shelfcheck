// POST { title, author, work_key?, year?, force? } -> BookReport
// Each book is graded once and saved; later requests (from any family phone) come from the saved copy.

import { checkAppKey, cors, db, errorMessage, json } from "../_shared/http.ts";
import { MODEL, extractJson, runClaude, searchedUrls } from "../_shared/claude.ts";
import { gradeSystem, gradeUserMessage } from "../_shared/prompts.ts";
import {
  REPORT_JSON_SCHEMA,
  computeOverall,
  normalizeReport,
  type BookReport,
  type ModelReport,
} from "../_shared/report-schema.ts";
import { normalize } from "../_shared/match.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const denied = checkAppKey(req);
  if (denied) return denied;

  try {
    const { title, author, work_key, year, force } = await req.json();
    if (!title || typeof title !== "string") return json({ error: "Missing title" }, 400);

    const cacheKey: string = work_key || `t:${normalize(title)}|${normalize(author ?? "")}`;

    if (!force) {
      const { data } = await db().from("book_reports").select("report").eq("cache_key", cacheKey).maybeSingle();
      if (data?.report) return json({ ...data.report, cached: true });
    }

    const today = new Date().toISOString().slice(0, 10);
    const msg = await runClaude({
      max_tokens: 64000,
      system: gradeSystem(today),
      thinking: { type: "adaptive" },
      output_config: { effort: "high", format: { type: "json_schema", schema: REPORT_JSON_SCHEMA } },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 8 }],
      messages: [{ role: "user", content: gradeUserMessage({ title, author, year }) }],
    });

    const raw = normalizeReport(extractJson<ModelReport>(msg));
    if (raw.sources.length === 0) raw.sources = dedupe(searchedUrls(msg)).slice(0, 8);

    const report: BookReport = {
      ...raw,
      overall: computeOverall(raw.categories),
      graded_at: new Date().toISOString(),
      model: MODEL,
      cache_key: cacheKey,
    };

    const { error } = await db().from("book_reports").upsert({
      cache_key: cacheKey,
      title: report.title || title,
      author: report.author || author || null,
      report,
      model: MODEL,
      updated_at: report.graded_at,
    });
    if (error) console.error("cache save failed", error);

    return json({ ...report, cached: false });
  } catch (e) {
    console.error(e);
    return json({ error: errorMessage(e) }, 500);
  }
});

function dedupe(list: { title: string; url: string }[]) {
  const seen = new Set<string>();
  return list.filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
}
