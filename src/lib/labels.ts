import type { CategoryId, Prominence, Spread, ThemeId } from './types';

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  violence: 'Violence',
  gore: 'Gore',
  sexual_content: 'Sexual content',
  romance: 'Romance',
  language: 'Language',
  coded_language: 'Coded language',
  substances: 'Substances',
  self_harm_mental_health: 'Self-harm & mental health',
  disturbing_themes: 'Disturbing themes',
  hate_bullying: 'Hate & bullying',
  fear_horror: 'Fear & horror',
};

export const THEME_LABELS: Record<ThemeId, string> = {
  lgbtq: 'LGBTQ+',
  religion: 'Religion & spirituality',
  politics: 'Political & social messaging',
};

export const SPREAD_LABELS: Record<Spread, string> = {
  none: 'Not found',
  isolated: 'Isolated (1 scene)',
  occasional: 'Occasional (a few scenes)',
  recurring: 'Recurring (comes up often)',
  pervasive: 'Pervasive (throughout)',
};

export const SPREAD_SHORT: Record<Spread, string> = {
  none: '',
  isolated: 'isolated',
  occasional: 'occasional',
  recurring: 'recurring',
  pervasive: 'pervasive',
};

/** How full the "how much of the book" bar is, roughly matching the band's share of chapters. */
export const SPREAD_FILL: Record<Spread, number> = {
  none: 0,
  isolated: 0.05,
  occasional: 0.18,
  recurring: 0.42,
  pervasive: 0.8,
};

export const PROMINENCE_LABELS: Record<Prominence, string> = {
  none: 'None found',
  background: 'Background',
  supporting: 'Supporting',
  central: 'Central',
};

export const CONFIDENCE_LABELS = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
} as const;

/** "recurring violence, pervasive disturbing themes": each top category with its own spread. */
export function overallPhrase(r: { overall: { driven_by: CategoryId[] }; categories: { id: CategoryId; spread: Spread }[] }): string {
  return r.overall.driven_by
    .map((id) => {
      const c = r.categories.find((x) => x.id === id);
      return `${c ? SPREAD_SHORT[c.spread] + ' ' : ''}${CATEGORY_LABELS[id].toLowerCase()}`;
    })
    .join(', ');
}
