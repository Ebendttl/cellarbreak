import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GNOWEB_URL, LEVELS } from '../config';
import { deploys, solves } from '../chain/indexer';
import { useSolves } from '../chain/hooks';
import { useViewer } from '../state/store';
import { short } from '../ui/Shell';

export function Hall() {
  const viewer = useViewer();
  const mine = new Set(useSolves(viewer).data ?? []);
  const hall = useQuery({
    queryKey: ['hall'],
    queryFn: async () => {
      const solved = await solves(500);
      const winners = new Set(solved.map(s => `${s.player}:${s.level}`));
      const entries = (await Promise.all(LEVELS.map(async l => (await deploys(l.slug)).map(d => ({ ...d, level: l })))))
        .flat()
        .filter(d => winners.has(`${d.creator}:${d.level.slug}`));
      return { entries, outside: solved.length - entries.length };
    },
  });
  return (
    <section className="screen hall" aria-labelledby="hall-h">
      <h1 id="hall-h">Hall of Heists</h1>
      <p className="lede">Attacker realms that actually robbed a cask, straight from the chain. Each one stays blurred until you've tapped that cask yourself.</p>
      {hall.isLoading && <p className="dim">Reading every recorded heist…</p>}
      {hall.isError && <p className="dim">The indexer isn't answering; the hall opens when it does.</p>}
      {hall.data && hall.data.entries.length === 0 && (
        <p className="lede">No winning realms recorded through the client yet{hall.data.outside > 0 ? `; ${hall.data.outside} heist${hall.data.outside === 1 ? ' was' : 's were'} pulled off another way (raw gnokey or an agent), so their realms aren't on show` : ''}.</p>
      )}
      <div className="exhibits">
        {hall.data?.entries.map(e => {
          const open = mine.has(e.level.slug);
          const code = e.files.map(f => f.body).join('\n');
          return (
            <article key={`${e.creator}${e.path}`} className="exhibit">
              <header>
                <img src={`/assets/icons/${e.level.slug}.svg`} alt="" className="glyph" />
                <div><b>{e.level.title}</b><small>by <Link to={`/profile/${e.creator}`}>{short(e.creator)}</Link>, {e.bytes} bytes</small></div>
              </header>
              <pre className={open ? '' : 'blurred'} aria-hidden={!open}>{code}</pre>
              {!open && <p className="spoiler">Spoiler. <Link to={`/cask/${e.level.slug}`}>Tap {e.level.title}</Link> to read it.</p>}
              <a href={`${GNOWEB_URL}${e.path.replace('gno.land', '')}$source`} target="_blank" rel="noreferrer">{e.path.split('/').slice(-2).join('/')} on gnoweb</a>
            </article>
          );
        })}
      </div>
      {hall.data && hall.data.outside > 0 && hall.data.entries.length > 0 && <p className="dim">{hall.data.outside} more heist{hall.data.outside === 1 ? ' was' : 's were'} pulled off outside the client; those realms aren't indexed here.</p>}
    </section>
  );
}
