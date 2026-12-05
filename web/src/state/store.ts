// App state: the wallet, the viewer, settings and the tx terminal log.
import { create } from 'zustand';

export type LogLine = { id: number; at: number; kind: 'pending' | 'ok' | 'error' | 'info'; text: string };

const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

type State = {
  address: string | null;        // connected Adena account
  watch: string | null;          // spectator: an address to view without a wallet
  sound: boolean;
  adena: boolean;
  sceneReady: boolean;           // the 3D cellar's models and textures have loaded                // the Adena extension has injected window.adena
  blown: Record<string, number>; // hints revealed per level slug
  log: LogLine[];
  setAddress(a: string | null): void;
  setWatch(a: string | null): void;
  toggleSound(): void;
  blow(slug: string, n: number): void;
  push(kind: LogLine['kind'], text: string): number;
  update(id: number, kind: LogLine['kind'], text: string): void;
};

let seq = 0;
export const useStore = create<State>((set, get) => ({
  address: null,
  watch: load('th.watch', null),
  sound: load('th.sound', false),
  sceneReady: false,
  adena: typeof window !== 'undefined' && !!(window as { adena?: unknown }).adena,
  blown: load('th.blown', {}),
  log: [],
  setAddress: address => set({ address }),
  setWatch: watch => { save('th.watch', watch); set({ watch }); },
  toggleSound: () => { const sound = !get().sound; save('th.sound', sound); set({ sound }); },
  blow: (slug, n) => {
    const blown = { ...get().blown, [slug]: Math.max(get().blown[slug] ?? 0, n) };
    save('th.blown', blown);
    set({ blown });
  },
  push: (kind, text) => {
    const id = ++seq;
    set({ log: [...get().log.slice(-60), { id, at: Date.now(), kind, text }] });
    return id;
  },
  update: (id, kind, text) => set({ log: get().log.map(l => (l.id === id ? { ...l, kind, text } : l)) }),
}));

/** The address whose game we are looking at: the wallet, else a watched address. */
export const useViewer = () => useStore(s => s.address ?? s.watch);

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
