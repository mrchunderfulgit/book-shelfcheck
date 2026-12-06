// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { computeOverall, normalizeReport, type ModelReport } from '../supabase/functions/_shared/report-schema.ts';

const base: ModelReport = {
  enough_information: true,
  title: 'X',
  author: 'Y',
  series_name: null,
  series_number: null,
  published_year: null,
  reference_age: null,
  verdict: '',
  confidence: 'medium',
  confidence_reason: '',
  categories: [],
  hot_spots: [],
  theme_flags: [],
  series_note: null,
  talk_prompts: [],
  sources: [],
};

test('overall level is the single highest peak, with that category spread', () => {
  const r = normalizeReport({
    ...base,
    categories: [
      { id: 'violence', peak: 3, spread: 'recurring', where: '', note: '', context: 'neutral' },
      { id: 'romance', peak: 1, spread: 'pervasive', where: '', note: '', context: 'neutral' },
    ],
  });
  const o = computeOverall(r.categories);
  assert.equal(o.level, 3);
  assert.equal(o.label, 'Strong');
  assert.deepEqual(o.driven_by, ['violence']);
  assert.equal(o.spread, 'recurring');
});

test('theme flags never change the overall level', () => {
  const r = normalizeReport({
    ...base,
    categories: [{ id: 'language', peak: 1, spread: 'isolated', where: '', note: '', context: 'neutral' }],
    theme_flags: [{ id: 'lgbtq', prominence: 'central', spread: 'pervasive', where: '', note: '' }],
  });
  assert.equal(computeOverall(r.categories).level, 1);
});

test('normalize fills all 11 categories and 3 theme flags, clamps bad peaks, drops bad urls', () => {
  const r = normalizeReport({
    ...base,
    categories: [{ id: 'gore', peak: 9, spread: 'isolated', where: '', note: '', context: 'neutral' }],
    sources: [
      { title: 'ok', url: 'https://example.com' },
      { title: 'bad', url: 'javascript:alert(1)' },
    ],
  });
  assert.equal(r.categories.length, 11);
  assert.equal(r.theme_flags.length, 3);
  assert.equal(r.categories.find((c) => c.id === 'gore')!.peak, 4);
  assert.equal(r.sources.length, 1);
});

test('a clean book is None with no drivers', () => {
  const o = computeOverall(normalizeReport(base).categories);
  assert.equal(o.level, 0);
  assert.equal(o.label, 'None');
  assert.deepEqual(o.driven_by, []);
});
