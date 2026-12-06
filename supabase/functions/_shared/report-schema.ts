// The shape of a ShelfCheck book report, shared by the grading prompt and the app.
// Rating rules come from "Parent Book Report: Design v1":
//   - Peak 0-4 per category (None, Mild, Moderate, Strong, Explicit)
//   - Spread: how much of the book (isolated, occasional, recurring, pervasive)
//   - Overall level = the single highest Peak, shown with that category's Spread
//   - Theme flags (LGBTQ+, religion, politics) are neutral facts and NEVER change the overall level

export const CATEGORY_IDS = [
  "violence",
  "gore",
  "sexual_content",
  "romance",
  "language",
  "coded_language",
  "substances",
  "self_harm_mental_health",
  "disturbing_themes",
  "hate_bullying",
  "fear_horror",
] as const;

export const THEME_IDS = ["lgbtq", "religion", "politics"] as const;
export const SPREADS = ["none", "isolated", "occasional", "recurring", "pervasive"] as const;
export const PROMINENCE = ["none", "background", "supporting", "central"] as const;
export const CONFIDENCE = ["high", "medium", "low"] as const;
export const CONTEXT = ["shown_as_wrong", "neutral", "glamorized", "not_applicable"] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];
export type ThemeId = (typeof THEME_IDS)[number];
export type Spread = (typeof SPREADS)[number];
export type Prominence = (typeof PROMINENCE)[number];
export type Confidence = (typeof CONFIDENCE)[number];

export interface CategoryScore {
  id: CategoryId;
  peak: number; // 0-4
  spread: Spread;
  where: string;
  note: string;
  context: (typeof CONTEXT)[number];
}

export interface ThemeFlag {
  id: ThemeId;
  prominence: Prominence;
  spread: Spread;
  where: string;
  note: string;
}

export interface HotSpot {
  category: CategoryId;
  where: string;
  description: string;
}

/** What the model returns. */
export interface ModelReport {
  enough_information: boolean;
  title: string;
  author: string;
  series_name: string | null;
  series_number: number | null;
  published_year: number | null;
  reference_age: string | null;
  verdict: string;
  confidence: Confidence;
  confidence_reason: string;
  categories: CategoryScore[];
  hot_spots: HotSpot[];
  theme_flags: ThemeFlag[];
  series_note: string | null;
  talk_prompts: string[];
  sources: { title: string; url: string }[];
}

/** What we store and send to the app: the model report plus the computed overall level. */
export interface BookReport extends ModelReport {
  overall: {
    level: number; // 0-4, highest peak across categories
    label: string; // None..Explicit
    driven_by: CategoryId[];
    spread: Spread;
  };
  graded_at: string;
  model: string;
  cache_key: string;
}

export const PEAK_LABELS = ["None", "Mild", "Moderate", "Strong", "Explicit"];
const SPREAD_RANK: Record<Spread, number> = {
  none: 0,
  isolated: 1,
  occasional: 2,
  recurring: 3,
  pervasive: 4,
};

/** Overall = highest Peak. Computed in code so the model can't fudge it. Theme flags are ignored on purpose. */
export function computeOverall(categories: CategoryScore[]): BookReport["overall"] {
  const level = categories.reduce((m, c) => Math.max(m, clampPeak(c.peak)), 0);
  const top = categories.filter((c) => clampPeak(c.peak) === level && level > 0);
  const spread = top.reduce<Spread>(
    (best, c) => (SPREAD_RANK[c.spread] > SPREAD_RANK[best] ? c.spread : best),
    "none",
  );
  return {
    level,
    label: PEAK_LABELS[level],
    driven_by: top.map((c) => c.id),
    spread,
  };
}

export function clampPeak(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(4, Math.round(n)));
}

const str = { type: "string" };
const nullableStr = { anyOf: [{ type: "string" }, { type: "null" }] };
const nullableInt = { anyOf: [{ type: "integer" }, { type: "null" }] };

/** JSON schema for structured output. All objects need additionalProperties:false and full required lists. */
export const REPORT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "enough_information",
    "title",
    "author",
    "series_name",
    "series_number",
    "published_year",
    "reference_age",
    "verdict",
    "confidence",
    "confidence_reason",
    "categories",
    "hot_spots",
    "theme_flags",
    "series_note",
    "talk_prompts",
    "sources",
  ],
  properties: {
    enough_information: { type: "boolean" },
    title: str,
    author: str,
    series_name: nullableStr,
    series_number: nullableInt,
    published_year: nullableInt,
    reference_age: nullableStr,
    verdict: str,
    confidence: { type: "string", enum: [...CONFIDENCE] },
    confidence_reason: str,
    categories: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "peak", "spread", "where", "note", "context"],
        properties: {
          id: { type: "string", enum: [...CATEGORY_IDS] },
          peak: { type: "integer", enum: [0, 1, 2, 3, 4] },
          spread: { type: "string", enum: [...SPREADS] },
          where: str,
          note: str,
          context: { type: "string", enum: [...CONTEXT] },
        },
      },
    },
    hot_spots: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["category", "where", "description"],
        properties: {
          category: { type: "string", enum: [...CATEGORY_IDS] },
          where: str,
          description: str,
        },
      },
    },
    theme_flags: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "prominence", "spread", "where", "note"],
        properties: {
          id: { type: "string", enum: [...THEME_IDS] },
          prominence: { type: "string", enum: [...PROMINENCE] },
          spread: { type: "string", enum: [...SPREADS] },
          where: str,
          note: str,
        },
      },
    },
    series_note: nullableStr,
    talk_prompts: { type: "array", items: str },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "url"],
        properties: { title: str, url: str },
      },
    },
  },
} as const;

/** Fill gaps so the app never crashes on a slightly-off model answer. */
export function normalizeReport(r: ModelReport): ModelReport {
  const byId = new Map<string, CategoryScore>();
  for (const c of r.categories ?? []) {
    if ((CATEGORY_IDS as readonly string[]).includes(c.id)) {
      const peak = clampPeak(c.peak);
      byId.set(c.id, { ...c, peak, spread: peak === 0 ? "none" : c.spread });
    }
  }
  const categories = CATEGORY_IDS.map(
    (id) =>
      byId.get(id) ?? { id, peak: 0, spread: "none" as Spread, where: "", note: "", context: "not_applicable" as const },
  );
  const themeById = new Map<string, ThemeFlag>();
  for (const t of r.theme_flags ?? []) {
    if ((THEME_IDS as readonly string[]).includes(t.id)) themeById.set(t.id, t);
  }
  const theme_flags = THEME_IDS.map(
    (id) => themeById.get(id) ?? { id, prominence: "none" as Prominence, spread: "none" as Spread, where: "", note: "" },
  );
  return {
    ...r,
    categories,
    theme_flags,
    hot_spots: r.hot_spots ?? [],
    talk_prompts: r.talk_prompts ?? [],
    sources: (r.sources ?? []).filter((s) => /^https?:\/\//.test(s.url)),
  };
}
