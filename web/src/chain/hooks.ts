// TanStack Query hooks over the chain reads.
import { useQuery } from '@tanstack/react-query';
import { HUB, LEVELS, levelPath, type Level } from '../config';
import { chainHeight, ChainError, latestRealm, qeval, qfile, qrender } from './rpc';
import { deploys, runs } from './indexer';

/** Onyx liveness: the block height, polled. An error means the cellar is dark. */
export const useChainHeight = () =>
  useQuery({ queryKey: ['height'], queryFn: chainHeight, refetchInterval: 15_000, retry: 1 });

/** Which casks this player has tapped (hub.Solves). */
export const useSolves = (addr: string | null) =>
  useQuery({
    queryKey: ['solves', addr],
    enabled: !!addr,
    queryFn: () => qeval<string[]>(HUB, `Solves("${addr}")`),
    refetchInterval: 20_000,
  });

/** The hub's own seal images for a player, by level title (from Render player/<addr>). */
export const useSeals = (addr: string | null) =>
  useQuery({
    queryKey: ['seals', addr],
    enabled: !!addr,
    queryFn: async () => {
      const md = await qrender(HUB, `player/${addr}`);
      return Object.fromEntries([...md.matchAll(/!\[Seal of ([^\]]+)\]\((data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)\)/g)].map(m => [m[1], m[2]]));
    },
  });

/** Solve counts per level (hub.SolveCount). */
export const useSolveCounts = () =>
  useQuery({
    queryKey: ['solveCounts'],
    queryFn: async () => Object.fromEntries(await Promise.all(LEVELS.map(async l => [l.slug, await qeval<number>(HUB, `SolveCount("${l.slug}")`)]))),
    refetchInterval: 30_000,
  });

/** The level's vulnerable source, read from the chain itself. */
export const useLevelSource = (level: Level) =>
  useQuery({ queryKey: ['source', level.slug], queryFn: () => qfile(`${levelPath(level.slug)}/${level.file}`), staleTime: Infinity });

export type StatValue = { label: string; value: unknown; gold?: boolean; format?: string };
/** Live instance state: each stat expression evaluated for this player. null = no instance yet. */
export const useInstance = (level: Level, addr: string | null) =>
  useQuery({
    queryKey: ['instance', level.slug, addr],
    enabled: !!addr && level.stats.length > 0,
    refetchInterval: 4_000,
    queryFn: async (): Promise<StatValue[] | null> => {
      try {
        return await Promise.all(level.stats.map(async s => ({
          label: s.label, gold: s.gold, format: s.format,
          value: await qeval(levelPath(level.slug), s.expr.replaceAll('{p}', addr!)),
        })));
      } catch (e) {
        if (e instanceof ChainError && /call Instance first/.test(e.message)) return null;
        throw e;
      }
    },
  });

/** The player's newest attacker realm for this cask (see latestRealm). */
export const useRealm = (level: Level, addr: string | null) =>
  useQuery({ queryKey: ['realm', level.slug, addr], enabled: !!addr, queryFn: () => latestRealm(addr!, level.order) });

/** Whether the hub has a solve on record for this player and cask. */
export const useSolved = (level: Level, addr: string | null) =>
  useQuery({ queryKey: ['solved', level.slug, addr], enabled: !!addr, queryFn: () => qeval<boolean>(HUB, `HasSolved("${addr}", "${level.slug}")`) });

/** The player's own numbers from the indexer: gas of their latest run, size of their latest realm. */
export const useMyStats = (level: Level, addr: string | null) =>
  useQuery({
    queryKey: ['mystats', level.slug, addr],
    enabled: !!addr,
    queryFn: async () => {
      const [r, d] = await Promise.all([runs(level.slug), deploys(level.slug)]);
      const run = r.filter(x => x.caller === addr).sort((a, b) => b.height - a.height)[0];
      const dep = d.filter(x => x.creator === addr).sort((a, b) => b.height - a.height)[0];
      return { gas: run?.gas, bytes: dep?.bytes };
    },
  });
