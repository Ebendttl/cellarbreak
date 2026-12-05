import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LEVELS } from '../config';
import { useSeals, useSolveCounts } from '../chain/hooks';
import { useViewer } from '../state/store';
import { Barkeep } from '../ui/Barkeep';
import { DarkCellar } from '../ui/Shell';
import { bark } from '../ui/barks';
import { play } from '../audio/sfx';

export function Cellar({ three, hover, lit }: { three: boolean; hover: string | null; lit: Set<string> }) {
  const counts = useSolveCounts();
  const seals = useSeals(useViewer());
  const [line, setLine] = useState(() => bark('welcome'));
  useEffect(() => {
    const t = setInterval(() => setLine(bark('idle')), 14_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (hover) play('creak', { volume: 0.25, rate: 1.2 }); }, [hover]);
  const focused = LEVELS.find(l => l.slug === hover);

  return (
    <section className={`cellar-screen ${three ? '' : 'flat'}`} aria-labelledby="cellar-h">
      <div className="cellar-head">
        <h1 id="cellar-h">The cellar</h1>
        <p className="lede">Eight casks on the racks. Each one is a realm on Onyx with a real flaw. Pick a cask to open its case file.</p>
        <DarkCellar />
      </div>

      <ol className="cask-ledger" aria-label="Casks">
        {LEVELS.map(l => (
          <li key={l.slug} className={`${lit.has(l.slug) ? 'tapped' : ''} ${hover === l.slug ? 'hot' : ''}`}>
            <Link to={`/cask/${l.slug}`} onMouseEnter={() => play('ui-select', { volume: 0.2 })}>
              {seals.data?.[l.title]
                ? <img src={seals.data[l.title]} alt="" className="glyph seal-mini" />
                : <img src={`/assets/icons/${l.slug}.svg`} alt="" className="glyph" />}
              <span className="rune">{['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][l.order]}</span>
              <span className="name"><b>{l.title}</b><small>{l.threat}</small></span>
              <span className="state">
                {lit.has(l.slug) ? 'Tapped' : 'Locked'}
                <small>{counts.data ? `${counts.data[l.slug] ?? 0} solved` : counts.isError ? 'dark' : '…'}</small>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {focused && three && (
        <div className="cask-tip" role="status">
          <b>{focused.title}</b> <span>{focused.qc}</span>
        </div>
      )}

      <aside className="bark" aria-live="polite">
        <Barkeep mood={lit.size ? 'amused' : 'neutral'} size={72} />
        <p>“{line}”</p>
      </aside>
    </section>
  );
}
