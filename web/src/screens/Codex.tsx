import { Link } from 'react-router-dom';
import { LEVELS } from '../config';
import { CODEX } from '../codex';
import { useSolves } from '../chain/hooks';
import { useViewer } from '../state/store';

export function Codex() {
  const viewer = useViewer();
  const solves = useSolves(viewer);
  const open = new Set(solves.data ?? []);
  return (
    <section className="screen codex" aria-labelledby="codex-h">
      <h1 id="codex-h">The Codex</h1>
      <p className="lede">A field manual of Gno threat classes. Each page unlocks when you tap its cask, and links to the official notes it came from.</p>
      <div className="codex-actions">
        <button className="btn btn-oak" onClick={() => print()} disabled={open.size === 0}>Print your field manual</button>
        {!viewer && <span className="dim">Connect a wallet or watch an address to see which pages are yours.</span>}
      </div>
      <div className="pages">
        {CODEX.map(e => {
          const level = LEVELS.find(l => l.slug === e.slug)!;
          const unlocked = open.has(e.slug);
          return (
            <article key={e.slug} className={`page ${unlocked ? 'open' : 'sealed'}`} aria-labelledby={`cx-${e.slug}`}>
              <img src={`/assets/icons/${e.slug}.svg`} alt="" className="glyph" />
              <p className="no">Cask {['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][level.order]}, {level.title}</p>
              <h2 id={`cx-${e.slug}`}>{e.name}</h2>
              {unlocked ? (
                <>
                  <p>{e.what}</p>
                  <h3>Why it bites in Gno</h3>
                  <p>{e.gno}</p>
                  <h3>The fix</h3>
                  <pre>{e.fix}</pre>
                  <p className="refs">{e.refs.map(([t, u]) => <a key={t} href={u} target="_blank" rel="noreferrer">{t}</a>)}</p>
                </>
              ) : (
                <p className="sealed-note">Sealed. <Link to={`/cask/${e.slug}`}>Tap this cask</Link> to read the page.</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
