-- Shared library of graded books: each book is graded once, then served from here.
create table if not exists public.book_reports (
  cache_key   text primary key,          -- Open Library work id, or normalized "title|author"
  title       text not null,
  author      text,
  report      jsonb not null,
  model       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Parent corrections from the "Report a problem" button.
create table if not exists public.problem_reports (
  id          bigint generated always as identity primary key,
  cache_key   text not null,
  message     text not null,
  created_at  timestamptz not null default now()
);

-- Lock both tables: only the server functions (secret key) can read or write.
alter table public.book_reports enable row level security;
alter table public.problem_reports enable row level security;
