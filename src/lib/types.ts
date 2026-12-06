// Re-export the shapes shared with the server so the app and backend never drift apart.
import type { BookReport } from '../../supabase/functions/_shared/report-schema';

export * from '../../supabase/functions/_shared/report-schema';
export * from '../../supabase/functions/_shared/list-schema';

/** One book in the family library on this phone. */
export interface LibraryBook {
  key: string; // same as the server cache key
  title: string;
  author: string | null;
  year: number | null;
  coverUrl: string | null;
  workKey: string | null;
  status: 'queued' | 'grading' | 'done' | 'error';
  error?: string;
  report?: BookReport;
  alreadyRead: boolean;
  parentNote: string | null;
  addedAt: string;
}

/** A row on the confirm screen, before grading. */
export interface DraftBook {
  id: string;
  include: boolean;
  title: string;
  author: string;
  group: 'books' | 'suggestions' | 'crossed_out' | 'unclear' | 'not_books';
  lineNumber: number | null;
  rawText: string;
  alreadyRead: boolean;
  parentNote: string | null;
  confidence: 'high' | 'medium' | 'low';
  coverUrl: string | null;
  workKey: string | null;
  year: number | null;
  matched: boolean;
}
