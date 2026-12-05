import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasAdena } from '../chain/adena';
import { useConnect } from '../ui/Shell';
import { useStore } from '../state/store';
import { cork } from '../audio/sfx';

export function Title({ three }: { three: boolean }) {
  const nav = useNavigate();
  const connect = useConnect();
  const address = useStore(s => s.address);
  const setWatch = useStore(s => s.setWatch);
  const [watching, setWatching] = useState(false);
  const [addr, setAddr] = useState('');
  const valid = /^g1[02-9ac-hj-np-z]{38}$/.test(addr.trim());

  const descend = async () => {
    cork();
    if (!address && hasAdena()) await connect();
    nav('/cellar');
  };

  return (
    <section className={`title-screen ${three ? '' : 'flat'}`} aria-labelledby="title-h">
      <div className="title-card">
        <h1 id="title-h">Tavern <i>Heist</i></h1>
        <p>A security wargame for gno.land. Every cask in this cellar is a realm with a real flaw. Write the realm that robs it.</p>
        <div className="title-actions">
          <button className="btn btn-brass" onClick={descend}>{address || hasAdena() ? 'Descend' : 'Descend without a wallet'}</button>
          <button className="btn btn-ghost" onClick={() => setWatching(w => !w)} aria-expanded={watching}>Watch only</button>
        </div>
        {watching && (
          <form className="watch-form" onSubmit={e => { e.preventDefault(); setWatch(valid ? addr.trim() : null); nav('/cellar'); }}>
            <label htmlFor="watch-addr">Whose heists? A g1 address, or leave it empty to just look around.</label>
            <div>
              <input id="watch-addr" value={addr} onChange={e => setAddr(e.target.value)} placeholder="g1…" spellCheck={false} autoComplete="off" />
              <button className="btn btn-oak" type="submit">{addr && !valid ? 'Not an address' : 'Watch'}</button>
            </div>
          </form>
        )}
        {!hasAdena() && <p className="fine">Playing needs the <a href="https://adena.app/" target="_blank" rel="noreferrer">Adena wallet</a> on gno.land's Onyx testnet. Watching needs nothing.</p>}
      </div>
    </section>
  );
}
