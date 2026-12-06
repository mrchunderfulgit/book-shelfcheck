// What the "read my list / photo" step returns. Shared by the read-list function and the app.

export const ITEM_KINDS = ["book", "handwritten_suggestion", "not_a_book", "unclear"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export interface ReadItem {
  title: string;
  author: string | null;
  line_number: number | null;
  kind: ItemKind;
  crossed_out: boolean;
  already_read: boolean;
  parent_note: string | null;
  raw_text: string;
  confidence: "high" | "medium" | "low";
}

export interface BookMatch {
  source: "openlibrary" | "googlebooks";
  work_key: string; // stable id for the story (not the edition)
  title: string;
  authors: string[];
  year: number | null;
  cover_url: string | null;
  isbn: string | null;
  pages: number | null;
}

export interface ReadResult {
  input_type: "spines" | "printed_list" | "handwritten_list" | "typed_text" | "other";
  items: (ReadItem & { match: BookMatch | null })[];
  unreadable_notes: string[];
}

const str = { type: "string" };
const nullableStr = { anyOf: [{ type: "string" }, { type: "null" }] };

export const READ_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["input_type", "items", "unreadable_notes"],
  properties: {
    input_type: { type: "string", enum: ["spines", "printed_list", "handwritten_list", "typed_text", "other"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "title",
          "author",
          "line_number",
          "kind",
          "crossed_out",
          "already_read",
          "parent_note",
          "raw_text",
          "confidence",
        ],
        properties: {
          title: str,
          author: nullableStr,
          line_number: { anyOf: [{ type: "integer" }, { type: "null" }] },
          kind: { type: "string", enum: [...ITEM_KINDS] },
          crossed_out: { type: "boolean" },
          already_read: { type: "boolean" },
          parent_note: nullableStr,
          raw_text: str,
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
    unreadable_notes: { type: "array", items: str },
  },
} as const;
