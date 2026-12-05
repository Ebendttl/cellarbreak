// The Barkeep's names for his thieves, by casks robbed. Derived from the hub's
// own solve records; nothing new on chain.
import { FEATURES } from '../features';

const TITLES: [number, string][] = [[8, 'Master of the Keys'], [6, 'Cellar Ghost'], [4, 'Lock Whisperer'], [2, 'Cellar Rat'], [1, 'Pickpocket']];

/** The title for a thief with n casks, or null (none yet, or the flag is off). */
export function titleFor(n: number): string | null {
  if (!FEATURES.titles) return null;
  return TITLES.find(([at]) => n >= at)?.[1] ?? null;
}

/** The title earned by exactly the nth cask, if that cask earned one. */
export function newTitleAt(n: number): string | null {
  if (!FEATURES.titles) return null;
  return TITLES.find(([at]) => at === n)?.[1] ?? null;
}
