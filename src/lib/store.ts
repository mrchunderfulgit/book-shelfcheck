// The family library on this phone, plus the grading queue.
// Saved on the phone (see kv.ts) so it survives closing the app.

import { useSyncExternalStore } from 'react';

import { gradeBook } from './api';
import { kv } from './kv';
import type { DraftBook, LibraryBook, ReadResult } from './types';

const KEY = 'shelfcheck.library.v1';
const MAX_PARALLEL = 2; // grade two books at a time

type State = { books: LibraryBook[]; draft: DraftBook[] | null; draftNotes: string[] };

let state: State = { books: load(), draft: null, draftNotes: [] };
const listeners = new Set<() => void>();

function load(): LibraryBook[] {
  try {
    const raw = kv.get(KEY);
    const books: LibraryBook[] = raw ? JSON.parse(raw) : [];
    // Anything that was mid-grade when the app closed goes back in the queue.
    return books.map((b) => (b.status === 'grading' ? { ...b, status: 'queued' } : b));
  } catch {
    return [];
  }
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.books) kv.set(KEY, JSON.stringify(state.books));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

export const getState = () => state;

// ---------- confirm screen draft ----------

export function setDraftFromRead(result: ReadResult) {
  const draft: DraftBook[] = result.items.map((item, i) => {
    const group: DraftBook['group'] =
      item.kind === 'not_a_book'
        ? 'not_books'
        : item.kind === 'unclear'
          ? 'unclear'
          : item.crossed_out
            ? 'crossed_out'
            : item.kind === 'handwritten_suggestion'
              ? 'suggestions'
              : 'books';
    return {
      id: `${Date.now()}-${i}`,
      include: group === 'books', // the parent opts in to everything else
      title: item.match?.title ?? item.title,
      author: item.match?.authors?.[0] ?? item.author ?? '',
      group,
      lineNumber: item.line_number,
      rawText: item.raw_text,
      alreadyRead: item.already_read,
      parentNote: item.parent_note,
      confidence: item.confidence,
      coverUrl: item.match?.cover_url ?? null,
      workKey: item.match?.work_key ?? null,
      year: item.match?.year ?? null,
      matched: !!item.match,
    };
  });
  set({ draft, draftNotes: result.unreadable_notes });
}

export function updateDraft(id: string, patch: Partial<DraftBook>) {
  if (!state.draft) return;
  set({
    draft: state.draft.map((d) => {
      if (d.id !== id) return d;
      const next = { ...d, ...patch };
      // Editing the title or author means the old book match no longer applies.
      if (patch.title !== undefined || patch.author !== undefined) {
        next.workKey = null;
        next.coverUrl = null;
        next.matched = false;
      }
      return next;
    }),
  });
}

export function addDraftRow() {
  const row: DraftBook = {
    id: `${Date.now()}-new`,
    include: true,
    title: '',
    author: '',
    group: 'books',
    lineNumber: null,
    rawText: 'Added by you',
    alreadyRead: false,
    parentNote: null,
    confidence: 'high',
    coverUrl: null,
    workKey: null,
    year: null,
    matched: false,
  };
  set({ draft: [...(state.draft ?? []), row] });
}

export function clearDraft() {
  set({ draft: null, draftNotes: [] });
}

// ---------- library + grading queue ----------

export function bookKey(title: string, author: string | null, workKey: string | null): string {
  if (workKey) return workKey;
  const n = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/^(the|a|an)\s+/, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  return `t:${n(title)}|${n(author ?? '')}`;
}

/** Adds the checked draft rows to the library and starts grading. Returns how many were added. */
export function commitDraft(): number {
  const picked = (state.draft ?? []).filter((d) => d.include && d.title.trim());
  const existing = new Set(state.books.map((b) => b.key));
  const now = new Date().toISOString();
  const added: LibraryBook[] = [];
  for (const d of picked) {
    const author = d.author.trim() || null;
    const key = bookKey(d.title.trim(), author, d.workKey);
    if (existing.has(key)) continue;
    existing.add(key);
    added.push({
      key,
      title: d.title.trim(),
      author,
      year: d.year,
      coverUrl: d.coverUrl,
      workKey: d.workKey,
      status: 'queued',
      alreadyRead: d.alreadyRead,
      parentNote: d.parentNote && !d.parentNote.includes('crossed out') ? d.parentNote : null,
      addedAt: now,
    });
  }
  set({ books: [...added, ...state.books], draft: null, draftNotes: [] });
  pump();
  return added.length;
}

function patchBook(key: string, patch: Partial<LibraryBook>) {
  set({ books: state.books.map((b) => (b.key === key ? { ...b, ...patch } : b)) });
}

export function removeBook(key: string) {
  set({ books: state.books.filter((b) => b.key !== key) });
}

export function regrade(key: string, force = false) {
  if (force) forceKeys.add(key);
  patchBook(key, { status: 'queued', error: undefined });
  pump();
}

const forceKeys = new Set<string>();
let running = 0;

/** Starts queued books until MAX_PARALLEL are grading. Called whenever the queue changes. */
export function pump() {
  while (running < MAX_PARALLEL) {
    const next = state.books.find((b) => b.status === 'queued');
    if (!next) return;
    running++;
    patchBook(next.key, { status: 'grading' });
    const force = forceKeys.has(next.key);
    forceKeys.delete(next.key);
    gradeBook({ title: next.title, author: next.author, workKey: next.workKey, year: next.year, force })
      .then((report) => patchBook(next.key, { status: 'done', report, error: undefined }))
      .catch((e: Error) => patchBook(next.key, { status: 'error', error: e.message }))
      .finally(() => {
        running--;
        pump();
      });
  }
}
