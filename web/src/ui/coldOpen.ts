// The cold open's timeline: a match strikes in the dark, a candle catches, the
// light blooms over the cellar while the camera comes in through the door, the
// title writes itself in gold, the Barkeep looks up. Once per session; any key
// or click jumps to the final frame; reduced motion never plays it.
import { create } from 'zustand';
import { FEATURES } from '../features';
import { reducedMotion } from '../state/store';

export const BEATS = ['dark', 'spark', 'candle', 'bloom', 'title', 'look', 'ready', 'done'] as const;
export type Beat = (typeof BEATS)[number];
const AT: Partial<Record<Beat, number>> = { spark: 300, candle: 800, bloom: 1300, title: 3000, look: 4300, ready: 5300, done: 6200 };
const KEY = 'th.coldopen';

function wanted() {
  if (!FEATURES.coldOpen || typeof location === 'undefined' || location.pathname !== '/') return false;
  if (new URLSearchParams(location.search).has('poster') || reducedMotion()) return false;
  try { return !sessionStorage.getItem(KEY); } catch { return false; }
}

// Dev only: ?coldopen=<beat> holds the opening on one beat, for captures.
const held = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('coldopen') as Beat | null : null;

type Opening = { beat: Beat; snapped: boolean; start(): () => void; skip(): void };
let timers: number[] = [];
export const useOpening = create<Opening>((set, get) => ({
  beat: held && BEATS.includes(held) ? held : wanted() ? 'dark' : 'done',
  snapped: false,
  start: () => {
    if (get().beat === 'done' || held) return () => {};
    try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    timers = Object.entries(AT).map(([b, ms]) => window.setTimeout(() => set({ beat: b as Beat }), ms));
    return () => timers.forEach(clearTimeout);
  },
  skip: () => { timers.forEach(clearTimeout); if (get().beat !== 'done') set({ beat: 'done', snapped: true }); },
}));

/** True once the timeline has reached beat b. */
export const reached = (beat: Beat, b: Beat) => BEATS.indexOf(beat) >= BEATS.indexOf(b);
