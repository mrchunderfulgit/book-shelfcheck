// Scores the photo reader against the family booklist (the v1 test set).
// Usage (after the server is set up and .env is filled in):
//   npm run check-booklist -- "C:\path\to\photo1.jpg" "C:\path\to\photo2.jpg"
// Costs one AI call per photo (a few cents). It does NOT grade books.

import { readFileSync } from 'node:fs';

import { BOOKLIST_EXPECTED } from '../src/lib/booklist-fixture.ts';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const appKey = process.env.EXPO_PUBLIC_SHELFCHECK_APP_KEY;
const publishable = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const photos = process.argv.slice(2);
if (!url || !appKey) throw new Error('Fill in .env first (see docs/SETUP.md).');
if (!photos.length) throw new Error('Pass one or more photo paths.');

const norm = (s: string) => s.toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const found: any[] = [];
for (const path of photos) {
  const res = await fetch(`${url}/functions/v1/read-list`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishable, 'x-shelfcheck-key': appKey },
    body: JSON.stringify({ image_base64: readFileSync(path).toString('base64'), media_type: 'image/jpeg' }),
  });
  const data: any = await res.json();
  if (!res.ok) throw new Error(data.error);
  found.push(...data.items);
  for (const n of data.unreadable_notes) console.log(`  note: ${n}`);
}

const books = BOOKLIST_EXPECTED.filter((e) => e.kind === 'book');
const got = new Map(found.map((f) => [norm(f.title), f]));
let hit = 0;
const missed: string[] = [];
const wrongFlags: string[] = [];
for (const e of books) {
  const f = got.get(norm(e.title));
  if (!f) {
    missed.push(`${e.title} (line ${e.line_number})`);
    continue;
  }
  hit++;
  if (f.already_read !== e.already_read) wrongFlags.push(`${e.title}: already_read should be ${e.already_read}`);
  if (f.crossed_out !== e.crossed_out) wrongFlags.push(`${e.title}: crossed_out should be ${e.crossed_out}`);
}
const expectedTitles = new Set(BOOKLIST_EXPECTED.map((e) => norm(e.title)));
const extras = found.filter((f) => !expectedTitles.has(norm(f.title)));
const junk = found.find((f) => /sunnypoint/i.test(f.title));

console.log(`\nBooks found: ${hit} of ${books.length} (${Math.round((hit / books.length) * 100)}%)`);
console.log(`Non-book (storage rack) flagged as not a book: ${junk?.kind === 'not_a_book' ? 'yes' : 'NO'}`);
const sugg = found.filter((f) => f.kind === 'handwritten_suggestion').map((f) => f.title);
console.log(`Handwritten suggestions: ${sugg.join(', ') || 'none'} (expected Breaking Dawn, Life and Death)`);
if (missed.length) console.log(`\nMissed:\n  ${missed.join('\n  ')}`);
if (wrongFlags.length) console.log(`\nWrong marks:\n  ${wrongFlags.join('\n  ')}`);
if (extras.length) console.log(`\nExtra or differently spelled:\n  ${extras.map((f) => `${f.title} [${f.kind}]`).join('\n  ')}`);
