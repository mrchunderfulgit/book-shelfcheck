import type { BookMatch } from "./list-schema.ts";

// Book matching: Open Library first (free, no key), Google Books if a key is set.
// Open Library asks apps to send a User-Agent that names the app.
const UA = "ShelfCheck/0.1 (family prototype)";

export async function matchBook(title: string, author: string | null): Promise<BookMatch | null> {
  const googleKey = Deno.env.get("GOOGLE_BOOKS_API_KEY");
  try {
    const ol = await openLibrary(title, author);
    if (ol) return ol;
  } catch (e) {
    console.warn("openlibrary failed", title, e);
  }
  if (googleKey) {
    try {
      return await googleBooks(title, author, googleKey);
    } catch (e) {
      console.warn("googlebooks failed", title, e);
    }
  }
  return null;
}

async function openLibrary(title: string, author: string | null): Promise<BookMatch | null> {
  const params = new URLSearchParams({
    title,
    limit: "5",
    fields: "key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median",
  });
  if (author) params.set("author", author);
  const res = await fetch(`https://openlibrary.org/search.json?${params}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`openlibrary ${res.status}`);
  const data = await res.json();
  const docs: any[] = data.docs ?? [];
  const best = pickBest(docs, title, (d) => d.title);
  if (!best) return null;
  return {
    source: "openlibrary",
    work_key: `ol:${best.key}`, // e.g. ol:/works/OL123W
    title: best.title,
    authors: best.author_name ?? [],
    year: best.first_publish_year ?? null,
    cover_url: best.cover_i ? `https://covers.openlibrary.org/b/id/${best.cover_i}-M.jpg` : null,
    isbn: best.isbn?.[0] ?? null,
    pages: best.number_of_pages_median ?? null,
  };
}

async function googleBooks(title: string, author: string | null, key: string): Promise<BookMatch | null> {
  let q = `intitle:${title}`;
  if (author) q += ` inauthor:${author}`;
  const params = new URLSearchParams({ q, maxResults: "5", printType: "books", key });
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`, {
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`googlebooks ${res.status}`);
  const data = await res.json();
  const items: any[] = data.items ?? [];
  const best = pickBest(items, title, (i) => i.volumeInfo?.title ?? "");
  if (!best) return null;
  const v = best.volumeInfo ?? {};
  const isbn = (v.industryIdentifiers ?? []).find((x: any) => x.type === "ISBN_13")?.identifier ?? null;
  return {
    source: "googlebooks",
    work_key: `gb:${normalize(v.title ?? title)}|${normalize(v.authors?.[0] ?? author ?? "")}`,
    title: v.title ?? title,
    authors: v.authors ?? [],
    year: v.publishedDate ? parseInt(String(v.publishedDate).slice(0, 4)) || null : null,
    cover_url: v.imageLinks?.thumbnail?.replace("http://", "https://") ?? null,
    isbn,
    pages: v.pageCount ?? null,
  };
}

/** Prefer an exact-ish title match; avoids "Cinder" matching a study guide called "Cinder: A Summary". */
function pickBest<T>(list: T[], wanted: string, getTitle: (t: T) => string): T | null {
  if (!list.length) return null;
  const w = normalize(wanted);
  const exact = list.find((x) => normalize(getTitle(x)) === w);
  if (exact) return exact;
  const starts = list.find((x) => normalize(getTitle(x)).startsWith(w));
  if (starts) return starts;
  const bad = /summary|study guide|workbook|sparknotes|analysis of/i;
  return list.find((x) => !bad.test(getTitle(x))) ?? null;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^(the|a|an)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Runs async jobs with a cap on how many run at once (Open Library asks for about 3 requests a second). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}
