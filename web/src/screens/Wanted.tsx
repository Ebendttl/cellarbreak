import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HUB, LEVELS } from '../config';
import { solves, type Solve } from '../chain/indexer';
import { titleFor } from '../ui/titles';
import { qeval } from '../chain/rpc';
import { DarkCellar, short } from '../ui/Shell';

type Thief = { player: string; casks: Set<string>; first: number; last: number };

/** Same order as the hub's board: more casks first, then the earlier last solve. */
export function rankThieves(all: Solve[]): Thief[] {
  const by = new Map<string, Thief>();
  for (const s of all) {
    const t = by.get(s.player) ?? { player: s.player, casks: new Set(), first: Infinity, last: 0 };
    t.casks.add(s.level); t.first = Math.min(t.first, s.height); t.last = Math.max(t.last, s.height);
    by.set(s.player, t);
  }
  return [...by.values()].sort((a, b) => b.casks.size - a.casks.size || a.last - b.last || a.player.localeCompare(b.player));
}

export function Wanted() {
  const feed = useQuery({ queryKey: ['solves-feed'], queryFn: () => solves(500), refetchInterval: 30_000 });
  const players = useQuery({ queryKey: ['players'], queryFn: () => qeval<number>(HUB, 'Players()') });
  const thieves = feed.data ? rankThieves(feed.data) : [];
  return (
    <section className="screen wanted" aria-labelledby="wanted-h">
      <h1 id="wanted-h">Wanted</h1>
      <p className="lede">Every thief the hub has on record, ranked the hub's way: most casks first, then whoever finished earliest. {players.data !== undefined && <>The hub counts {players.data} thief{players.data === 1 ? '' : 'ves'}.</>}</p>
      <DarkCellar />
      {feed.isLoading && <p className="dim">Reading the hub's records…</p>}
      {feed.isError && <p className="dim">The indexer isn't answering; the posters will go up when it does.</p>}
      {feed.data && thieves.length === 0 && <p className="lede">No posters yet. The cellar is untouched, which the Barkeep finds suspicious.</p>}
      <ol className="posters">
        {thieves.slice(0, 24).map((t, i) => (
          <li key={t.player} className="poster">
            <p className="rank">No. {i + 1}</p>
            <h2>Wanted</h2>
            {titleFor(t.casks.size) && <p className="alias">known as the {titleFor(t.casks.size)}</p>}
            <p className="for">for robbing {t.casks.size} cask{t.casks.size === 1 ? '' : 's'}</p>
            <div className="runes" aria-label={`Casks: ${[...t.casks].join(', ')}`}>
              {LEVELS.map(l => <span key={l.slug} className={t.casks.has(l.slug) ? 'on' : ''} title={l.title}>{['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][l.order]}</span>)}
            </div>
            <p className="who"><Link to={`/profile/${t.player}`}>{short(t.player)}</Link></p>
            <p className="when">first seen at block {t.first.toLocaleString('en-US')}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
