# ShelfCheck

A parent's guide to young adult books. Snap a photo of a shelf, a stack of spines, or a printed book list (or type titles), check the list, and get a report card for each book: how strong the content gets, how much of the book it fills, and where it is.

**Status:** phase 1 family prototype (Android + iPhone via Expo). Setup steps: [docs/SETUP.md](docs/SETUP.md).

## What a report shows
- **Overall level**: None, Mild, Moderate, Strong, or Explicit. It's the single highest category, shown with how much of the book it covers ("Strong, recurring violence"). General, not tied to a child's age.
- **11 categories**, each with a Peak (0 to 4) and a Spread (isolated, occasional, recurring, pervasive) plus where it happens: violence, gore, sexual content, romance, language, coded language, substances, self-harm and mental health, disturbing themes, hate and bullying, fear and horror.
- **Hot spots**: the 3 to 5 heaviest moments, described without graphic detail.
- **Theme flags** for LGBTQ+, religion, and political or social messaging. These are neutral facts and **never** change the overall level.
- **Confidence and sources.** If the AI can't find enough about a book, it says so instead of guessing.

## How it works
```
Phone app (Expo, React Native)
  ├─ photo or typed list ─▶ read-list  (Claude reads it, splits series, fixes typos; Open Library matches each book)
  ├─ parent checks the list
  └─ each book ─▶ grade-book (Claude Opus 5.5 + web search ─▶ structured report, saved in Supabase so each book is graded once)
```
- `src/app/`: screens (home and library, type titles, confirm list, book report)
- `src/lib/`: API calls, on-phone library and grading queue, demo data, the booklist test set
- `supabase/functions/`: server code (keeps the AI key off the phone)
- `supabase/functions/_shared/prompts.ts`: the grading rules the AI follows; tune here
- `supabase/migrations/`: database tables

## Commands
```bash
npm install            # once
npx expo start         # run the app (scan the QR code with Expo Go)
npm run typecheck      # check types
npm run lint           # lint
npm test               # unit tests for the rating rules
npm run deploy-server -- --remote=PROJECT_ID   # deploy server functions
npm run check-booklist -- photo1.jpg photo2.jpg  # score the photo reader on the family booklist
```

Grades are a guide, not a guarantee: they come from published reviews and guides, not from reading the full text.
