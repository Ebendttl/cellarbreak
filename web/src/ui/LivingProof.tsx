// Living proof on the title screen, read from Onyx and its indexer: what has
// been robbed so far, and a chalk ticker of recent claims. Real data only; an
// empty cellar says so.
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PAYOUT, levelBySlug } from '../config';
import { solves } from '../chain/indexer';
import { blockTime, fetchSeal } from '../chain/rpc';
import { short } from './Shell';

const useHeists = () => useQuery({
  queryKey: ['heists'],
  refetchInterval: 20_000,
  queryFn: async () => {
    const [first, repeats] = await Promise.all([solves(500), solves(500, 'HeistRepeated')]);
    return { first, repeats };
  },
});

function ago(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 90) return 'just now';
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export function ProofStrip() {
  const heists = useHeists();
  const last = heists.data?.first[0];
  const when = useQuery({ queryKey: ['blocktime', last?.height], enabled: !!last, queryFn: () => blockTime(last!.height), staleTime: Infinity });
  const seal = useQuery({ queryKey: ['seal', last?.level, last?.player], enabled: !!last, queryFn: () => fetchSeal(last!.player, last!.level), staleTime: Infinity });
  if (!heists.data) return null; // loading or indexer down: say nothing rather than guess
  const { first, repeats } = heists.data;
  if (!first.length) return <p className="proof quiet">The cellar's quiet. Nobody has robbed it yet.</p>;
  const gold = [...first, ...repeats].reduce((n, h) => n + (PAYOUT[h.level] ?? 0), 0);
  const thieves = new Set(first.map(h => h.player)).size;
  return (
    <dl className="proof" aria-label="Live from Onyx">
      <div><dt>gold robbed</dt><dd>{gold.toLocaleString('en-US')}</dd></div>
      <div><dt>heists pulled</dt><dd>{(first.length + repeats.length).toLocaleString('en-US')}</dd></div>
      <div><dt>thieves wanted</dt><dd>{thieves.toLocaleString('en-US')}</dd></div>
      <div className="last">
        {seal.data && <img src={seal.data} alt="" width={36} height={36} />}
        <span><dt>last heist</dt><dd>{when.data ? ago(when.data) : '…'} by <code>{short(last!.player)}</code></dd></span>
      </div>
    </dl>
  );
}

/** Recent claims scrolling slowly along a slate; new ones chalk themselves in. */
export function HeistTicker() {
  const heists = useHeists();
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const items = (heists.data?.first ?? []).slice(0, 12);
  useEffect(() => {
    const keys = items.map(h => h.hash + h.level);
    if (seen.current) setFresh(new Set(keys.filter(k => !seen.current!.has(k))));
    seen.current = new Set(keys);
  }, [items.map(h => h.hash).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length) return null;
  const line = items.map(h => (
    <span key={h.hash + h.level} className={fresh.has(h.hash + h.level) ? 'chalk new' : 'chalk'}>
      <code>{short(h.player)}</code> robbed {levelBySlug(h.level)?.title ?? h.level} <small>block {h.height}</small>
    </span>
  ));
  return (
    <div className="ticker" aria-label="Recent heists">
      <div className="ticker-track">{line}<span aria-hidden="true">{line}</span></div>
    </div>
  );
}
