import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { hasAdena } from '../chain/adena';
import { useConnect } from '../ui/Shell';
import { useStore } from '../state/store';
import { cork, strike } from '../audio/sfx';
import { reached, useOpening } from '../ui/coldOpen';
import { bark } from '../ui/barks';
import { FEATURES } from '../features';
import { HeistTicker, ProofStrip } from '../ui/LivingProof';

export function Title({ three }: { three: boolean }) {
  const nav = useNavigate();
  const connect = useConnect();
  const address = useStore(s => s.address);
  const setWatch = useStore(s => s.setWatch);
  const [watching, setWatching] = useState(false);
  const [addr, setAddr] = useState('');
  const valid = /^g1[02-9ac-hj-np-z]{38}$/.test(addr.trim());
  const beat = useOpening(s => s.beat);
  const adena = useStore(s => s.adena);
  const intro = beat !== 'done';
  const line = useTyped(useState(() => bark('welcome'))[0], reached(beat, 'look'), intro);
  const heat = useRef<SVGAnimateElement>(null);

  useEffect(() => useOpening.getState().start(), []);
  useEffect(() => { if (beat === 'spark') strike(); if (beat === 'title') heat.current?.beginElement(); }, [beat]);
  useEffect(() => { // any key or click skips to the final frame
    if (!intro) return;
    const skip = () => useOpening.getState().skip();
    addEventListener('pointerdown', skip); addEventListener('keydown', skip);
    return () => { removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); };
  }, [intro]);

  const descend = async () => {
    cork();
    if (!address && hasAdena()) await connect();
    nav('/cellar');
  };

  return (
    <section className={`title-screen ${three ? '' : 'flat'}`} aria-labelledby="title-h">
      {intro && createPortal( // above the top bar, which sits outside <main>
        <div className="cold" data-beat={beat} aria-hidden="true">
          <span className="match-spark" /><span className="match-flame" />
        </div>, document.body)}
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id="heat"><feTurbulence type="fractalNoise" baseFrequency="0.015 0.09" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="0"><animate ref={heat} attributeName="scale" values="14;6;0" dur="1.9s" begin="indefinite" fill="freeze" /></feDisplacementMap></filter>
      </svg>
      <div className="title-card" data-intro={intro || undefined}>
        <h1 id="title-h" className={intro && reached(beat, 'title') ? 'writing' : intro ? 'pre' : ''}>Cellar<i>break</i></h1>
        {(intro ? reached(beat, 'look') : true) && <p className="title-bark">“{line}”</p>}
        <p className={intro ? (reached(beat, 'ready') ? 'rise' : 'pre') : ''}>A security wargame for gno.land. Every cask in this cellar is a realm with a real flaw. Write the realm that robs it.</p>
        <div className={`title-actions ${intro ? (reached(beat, 'ready') ? 'rise' : 'pre') : ''}`}>
          <button className="btn btn-brass" onClick={descend}>{address || adena ? 'Descend' : 'Descend without a wallet'}</button>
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
        {FEATURES.livingProof && <div className={intro ? (reached(beat, 'ready') ? 'rise' : 'pre') : ''}><ProofStrip /></div>}
        {!adena && <p className={`fine ${intro ? (reached(beat, 'ready') ? 'rise' : 'pre') : ''}`}>Playing needs the <a href="https://adena.app/" target="_blank" rel="noreferrer">Adena wallet</a> on gno.land's Onyx testnet. Watching needs nothing.</p>}
      </div>
      {FEATURES.livingProof && !intro && <HeistTicker />}
    </section>
  );
}

/** Types a line out letter by letter once `go` is true; whole when not animating. */
function useTyped(text: string, go: boolean, animate: boolean) {
  const [n, setN] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate) { setN(text.length); return; }
    if (!go) return;
    const t = setInterval(() => setN(i => (i >= text.length ? (clearInterval(t), i) : i + 1)), 26);
    return () => clearInterval(t);
  }, [go, animate, text]);
  return text.slice(0, n);
}
