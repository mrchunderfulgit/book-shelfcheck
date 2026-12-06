// Ricky's real family wish list (2 photos, Dec 2026), typed out by hand.
// This is the v1 test set: what a perfect read of the photos should return.
// Used by Demo mode and by scripts/check-booklist.ts to score the photo reader.

import type { ReadItem } from './types';

type Line = { n: number; titles: string[]; author: string; read?: boolean; note?: string; crossed?: string };

const LINES: Line[] = [
  { n: 1, titles: ['Ignite Me', 'Restore Me', 'Defy Me', 'Imagine Me'], author: 'Tahereh Mafi' },
  { n: 2, titles: ['A Conspiracy of Charming Monsters'], author: 'Holly Black', note: '14+' },
  { n: 3, titles: ['Reckless', 'Fearless', 'Powerful', 'Fearful'], author: 'Lauren Roberts' },
  { n: 4, titles: ['The Ballad of Never After', 'A Curse for True Love', 'Mirror of Infinite Endings'], author: 'Stephanie Garber' },
  { n: 5, titles: ['Midnight Sun'], author: 'Stephenie Meyer', read: true },
  { n: 6, titles: ['All In', 'Bad Blood'], author: 'Jennifer Lynn Barnes' },
  { n: 7, titles: ['Legendary', 'Finale', 'Spectacular'], author: 'Stephanie Garber', read: true, note: '14+' },
  { n: 8, titles: ['Assistant to the Villain', 'Apprentice to the Villain', 'Accomplice to the Villain', 'Adversary to the Villain'], author: 'Hannah Nicole Maehrer' },
  { n: 9, titles: ['The Prison Healer', 'The Blood Traitor', 'The Gilded Cage'], author: 'Lynette Noni' },
  { n: 10, titles: ['The Elite', 'The One', 'Happily Ever After', 'The Heir', 'The Crown'], author: 'Kiera Cass' },
  { n: 11, titles: ['Divine Rivals', 'Ruthless Vows'], author: 'Rebecca Ross' },
  { n: 12, titles: ['The Rose Bargain'], author: 'Sasha Peyton Smith' },
  { n: 13, titles: ['Dance of Thieves'], author: 'Mary E. Pearson', crossed: '"13: Dance" crossed out' },
  { n: 14, titles: ["You've Reached Sam"], author: 'Dustin Thao' },
  { n: 15, titles: ['Better Than the Movies', 'Nothing Like the Movies'], author: 'Lynn Painter' },
  { n: 16, titles: ['One Dark Window'], author: 'Rachel Gillig', crossed: '"16: One D" crossed out' },
  { n: 17, titles: ['Red Queen', 'Glass Sword', "King's Cage", 'War Storm'], author: 'Victoria Aveyard' },
  { n: 18, titles: ['Six of Crows', 'Crooked Kingdom'], author: 'Leigh Bardugo' },
  { n: 19, titles: ['Cinder', 'Scarlet', 'Cress', 'Winter', 'Stars Above', 'Fairest'], author: 'Marissa Meyer' },
  { n: 20, titles: ['Renegades', 'Archenemies', 'Supernova'], author: 'Marissa Meyer' },
  { n: 21, titles: ['Legend', 'Prodigy', 'Champion'], author: 'Marie Lu', read: true },
  { n: 22, titles: ['21 Days of Fear'], author: 'Hervé Commère' },
  { n: 23, titles: ['Belladonna', 'Foxglove', 'Wisteria'], author: 'Adalyn Grace' },
  { n: 24, titles: ['The Blood of Hercules'], author: 'Jasmine Mas' },
  { n: 25, titles: ['The Final Gambit', 'The Brothers Hawthorne', 'The Gilded Blade', 'The Grandest Game', 'Glorious Rivals', 'Games Untold'], author: 'Jennifer Lynn Barnes' },
];

export const BOOKLIST_EXPECTED: ReadItem[] = [
  ...LINES.flatMap((l) =>
    l.titles.map<ReadItem>((t) => ({
      title: t,
      author: l.author,
      line_number: l.n,
      kind: 'book',
      crossed_out: !!l.crossed,
      already_read: !!l.read,
      parent_note: l.crossed ?? l.note ?? null,
      raw_text: `${l.n}: ${l.titles.join(', ')}: ${l.author}`,
      confidence: 'high',
    })),
  ),
  ...['Breaking Dawn', 'Life and Death'].map<ReadItem>((t) => ({
    title: t,
    author: 'Stephenie Meyer',
    line_number: 5,
    kind: 'handwritten_suggestion',
    crossed_out: false,
    already_read: false,
    parent_note: null,
    raw_text: 'breaking dawn? life+death?',
    confidence: 'medium',
  })),
  {
    title: 'SunnyPoint 3-Tier Delicate Compact Rolling Metal Storage',
    author: null,
    line_number: 26,
    kind: 'not_a_book',
    crossed_out: false,
    already_read: false,
    parent_note: null,
    raw_text: '26: SunnyPoint 3-Tier Delicate Compact Rolling Metal Storage',
    confidence: 'high',
  },
];
