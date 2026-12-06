// Talks to the ShelfCheck server functions on Supabase.
// If the .env file is not filled in yet, the app runs in Demo mode with sample data so you can try the screens for free.

import type { BookReport, ReadResult } from './types';
import { demoGrade, demoRead } from './demo';

const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const PUBLISHABLE = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const APP_KEY = process.env.EXPO_PUBLIC_SHELFCHECK_APP_KEY ?? '';

export const isDemoMode = !URL_ || !APP_KEY;

async function call<T>(fn: string, body: unknown, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${URL_.replace(/\/$/, '')}/functions/v1/${fn}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(PUBLISHABLE ? { apikey: PUBLISHABLE } : {}),
        'x-shelfcheck-key': APP_KEY,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Server error ${res.status}`);
    return data as T;
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('This took too long. Check your connection and try again.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function readList(input: { imageBase64?: string; text?: string }): Promise<ReadResult> {
  if (isDemoMode) return demoRead(input);
  return call<ReadResult>(
    'read-list',
    input.imageBase64 ? { image_base64: input.imageBase64, media_type: 'image/jpeg' } : { text: input.text },
    180_000,
  );
}

export async function gradeBook(book: {
  title: string;
  author: string | null;
  workKey: string | null;
  year: number | null;
  force?: boolean;
}): Promise<BookReport & { cached?: boolean }> {
  if (isDemoMode) return demoGrade(book.title, book.author);
  return call('grade-book', { title: book.title, author: book.author, work_key: book.workKey, year: book.year, force: book.force }, 300_000);
}

export async function reportProblem(cacheKey: string, message: string): Promise<void> {
  if (isDemoMode) return;
  await call('report-problem', { cache_key: cacheKey, message }, 30_000);
}
