// Demo mode: lets you try every screen before any paid keys are set up.
// The sample reports come from the "Parent Book Report: Design v1" doc (written from memory and
// Common Sense Media notes, not from a live AI run). They are clearly marked SAMPLE in the app.

import { BOOKLIST_EXPECTED } from './booklist-fixture';
import { computeOverall, normalizeReport, type BookReport, type CategoryScore, type ModelReport, type ReadResult } from './types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function demoRead(input: { imageBase64?: string; text?: string }): Promise<ReadResult> {
  await wait(1200);
  if (input.text && !input.imageBase64) {
    // Very simple local split so typing works in demo mode: "Title: Author" or "Title by Author", one per line.
    const items = input.text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const m = line.match(/^(.*?)(?:\s+by\s+|:\s*)(.+)$/i);
        return {
          title: (m ? m[1] : line).trim(),
          author: m ? m[2].trim() : null,
          line_number: null,
          kind: 'book' as const,
          crossed_out: false,
          already_read: false,
          parent_note: null,
          raw_text: line,
          confidence: 'medium' as const,
          match: null,
        };
      });
    return { input_type: 'typed_text', items, unreadable_notes: ['Demo mode: titles were split on your phone, not by the AI.'] };
  }
  return {
    input_type: 'printed_list',
    items: BOOKLIST_EXPECTED.map((i) => ({ ...i, match: null })),
    unreadable_notes: ['Demo mode: this is the family booklist typed in by hand, not a live read of your photo.'],
  };
}

export async function demoGrade(title: string, author: string | null): Promise<BookReport> {
  await wait(1500);
  const sample = SAMPLES.find((s) => s.title.toLowerCase() === title.trim().toLowerCase());
  if (!sample) {
    throw new Error('Demo mode only has sample reports for Legend, Legendary, and Midnight Sun. Connect the server to grade this book.');
  }
  const r = normalizeReport(sample);
  return {
    ...r,
    overall: computeOverall(r.categories),
    graded_at: new Date().toISOString(),
    model: 'sample (design doc)',
    cache_key: `demo:${title.toLowerCase()}|${(author ?? '').toLowerCase()}`,
  };
}

const c = (
  id: CategoryScore['id'],
  peak: number,
  spread: CategoryScore['spread'],
  where: string,
  note: string,
  context: CategoryScore['context'] = 'neutral',
): CategoryScore => ({ id, peak, spread, where, note, context });

const SAMPLES: ModelReport[] = [
  {
    enough_information: true,
    title: 'Legend',
    author: 'Marie Lu',
    series_name: 'Legend',
    series_number: 1,
    published_year: 2011,
    reference_age: '12+ (Common Sense Media)',
    verdict: 'Fast dystopian story with real brutality (torture, a parent shot in front of her son); romance stays at kissing and language is very light.',
    confidence: 'medium',
    confidence_reason: 'SAMPLE from the design doc: popular book, estimates from memory plus Common Sense Media notes.',
    categories: [
      c('violence', 3, 'recurring', 'Second half especially', "Torture described in several scenes; Day's mother is shot in the street.", 'shown_as_wrong'),
      c('disturbing_themes', 3, 'pervasive', 'Throughout', 'Plague, executions, losing family, government lab testing.', 'shown_as_wrong'),
      c('romance', 2, 'recurring', 'Second half', 'Attraction from the start; kissing and closeness, nothing more.'),
      c('gore', 2, 'occasional', 'Torture and battle scenes', 'Wounds and blood described.'),
      c('language', 1, 'occasional', 'Scattered', '"Hell," "damn."'),
      c('substances', 1, 'isolated', 'One fight-club scene', "Alcohol served; main characters don't drink."),
    ],
    hot_spots: [
      { category: 'violence', where: 'Part 1', description: "Day's mother is shot in the street." },
      { category: 'violence', where: 'Second half', description: 'Scenes of torture in custody.' },
      { category: 'disturbing_themes', where: 'Near the end', description: "A brother's death." },
    ],
    theme_flags: [
      { id: 'politics', prominence: 'central', spread: 'pervasive', where: 'Throughout', note: 'A military government lies to its people; rich vs poor; argues rebellion is right. Woven into the plot.' },
    ],
    series_note: 'Prodigy and Champion keep similar violence levels.',
    talk_prompts: ['Why do you think the Republic lied to its people?', 'Was June right to change sides?'],
    sources: [{ title: 'Common Sense Media (search \"Legend\")', url: 'https://www.commonsensemedia.org/' }],
  },
  {
    enough_information: true,
    title: 'Legendary',
    author: 'Stephanie Garber',
    series_name: 'Caraval',
    series_number: 2,
    published_year: 2018,
    reference_age: '13+ (Common Sense Media)',
    verdict: 'Noticeably steamier and darker than Caraval book 1: long, passionate kissing scenes and a few brutal attacks.',
    confidence: 'medium',
    confidence_reason: 'SAMPLE from the design doc: estimates from memory plus Common Sense Media notes.',
    categories: [
      c('violence', 3, 'occasional', 'A few scenes', 'Knife attack; a beating that shatters a wrist and nearly kills.'),
      c('sexual_content', 2, 'recurring', "Tella's scenes throughout", 'Long passionate kisses, hands under clothing; no sex on page.'),
      c('romance', 2, 'pervasive', 'Throughout', 'Love triangle drives the plot.'),
      c('language', 2, 'recurring', 'Scattered', '"Bastard" about a dozen times, "damn."'),
      c('substances', 2, 'occasional', 'Party scenes', 'A 16-year-old drinks wine, once to excess.'),
      c('disturbing_themes', 2, 'recurring', 'Throughout', 'Memories of an abusive father, manipulation, blood magic.'),
      c('gore', 1, 'occasional', 'Magic scenes', 'Blood used in spells.'),
    ],
    hot_spots: [
      { category: 'violence', where: 'Middle', description: 'A beating that nearly kills a character.' },
      { category: 'sexual_content', where: 'Scattered', description: 'The steamiest kissing scenes with Dante.' },
    ],
    theme_flags: [
      { id: 'religion', prominence: 'supporting', spread: 'recurring', where: 'Throughout', note: 'The Fates, an invented set of god-like beings, are worshipped and feared. Fantasy, not a real faith.' },
      { id: 'politics', prominence: 'background', spread: 'occasional', where: 'Late chapters', note: "A fight over an empire's throne." },
    ],
    series_note: 'A clear step up in sensuality from Caraval (book 1). You marked this series 14+.',
    talk_prompts: ['Was Tella right to trust Dante?', "How did the sisters' past shape their choices?"],
    sources: [{ title: 'Common Sense Media (search \"Legendary\")', url: 'https://www.commonsensemedia.org/' }],
  },
  {
    enough_information: true,
    title: 'Midnight Sun',
    author: 'Stephenie Meyer',
    series_name: 'Twilight Saga',
    series_number: 5,
    published_year: 2020,
    reference_age: '13+ (Common Sense Media)',
    verdict: "Twilight retold from Edward's view: mostly an intense romance; the danger is his constant urge to kill Bella and one violent attack at the end.",
    confidence: 'medium',
    confidence_reason: 'SAMPLE from the design doc: estimates from memory plus Common Sense Media notes.',
    categories: [
      c('violence', 3, 'occasional', 'Final chapters', 'Attack with blood loss, broken leg, cracked skull.'),
      c('romance', 2, 'pervasive', 'Throughout', 'Obsessive love; passionate kissing.'),
      c('fear_horror', 2, 'recurring', 'Throughout', "Edward's thoughts about killing Bella for her blood."),
      c('sexual_content', 2, 'isolated', 'Port Angeles chapter', 'Edward hears men planning to assault Bella; he stops them.', 'shown_as_wrong'),
      c('gore', 2, 'occasional', 'Final chapters', 'Blood and injuries.'),
      c('language', 1, 'occasional', 'Scattered', '"Damn," "hell."'),
      c('substances', 1, 'isolated', 'One mention', 'Men drinking in a bar.'),
    ],
    hot_spots: [
      { category: 'sexual_content', where: 'Port Angeles chapter', description: 'Men in an alley plan to attack Bella.' },
      { category: 'violence', where: 'Final chapters', description: 'The ballet studio attack.' },
    ],
    theme_flags: [
      { id: 'religion', prominence: 'supporting', spread: 'occasional', where: 'Scattered', note: "Edward wonders if vampires have souls; Carlisle's father was a pastor. Handled respectfully." },
    ],
    series_note: 'Heads up: Breaking Dawn is a big jump (wedding night aftermath and a gory birth scene).',
    talk_prompts: ['Is Edward protective or controlling?', 'What makes a relationship healthy?'],
    sources: [{ title: 'Common Sense Media (search \"Midnight Sun\")', url: 'https://www.commonsensemedia.org/' }],
  },
];
