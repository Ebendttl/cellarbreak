// Top bar, the Onyx status light, the dark-cellar notice and the ⌘K palette.
import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LEVELS } from '../config';
import { connect, hasAdena, onAccountChange, silentAccount } from '../chain/adena';
import { useChainHeight } from '../chain/hooks';
import { useStore } from '../state/store';
import { play } from '../audio/sfx';
import { FEATURES } from '../features';

export const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`;

export function useConnect() {
  const setAddress = useStore(s => s.setAddress);
  const push = useStore(s => s.push);
  return async () => {
    if (!hasAdena()) {
      window.open('https://adena.app/', '_blank', 'noopener');
      return;
    }
    const id = push('pending', 'Adena: asking to join the table…');
    try {
      const acct = await connect();
      setAddress(acct.address);
      useStore.getState().update(id, 'ok', `Adena: ${short(acct.address)} on ${acct.chainId}`);
      play('lock-click');
    } catch (e) {
      useStore.getState().update(id, 'error', `Adena: ${(e as Error).message}`);
    }
  };
}

/** The sound switch: a brass lever. Until it has been pulled once, it says so. */
function Lever() {
  const sound = useStore(s => s.sound);
  const toggle = useStore(s => s.toggleSound);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem('th.lever') && !sound; } catch { return false; } });
  return (
    <span className="lever-wrap">
      <button className="lever" aria-pressed={sound} aria-label={sound ? 'Sound on' : 'Sound off'} title={sound ? 'Sound on' : 'Sound off'}
        onClick={() => {
          toggle(); if (!sound) setTimeout(() => play('lock-click'), 30);
          if (hint) { setHint(false); try { localStorage.setItem('th.lever', '1'); } catch { /* private mode */ } }
        }}>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <rect x="6" y="20" width="18" height="6" rx="2" fill="#7a5a2a" stroke="#c9a45a" />
          <g className="arm"><rect x="13.5" y="6" width="3" height="16" rx="1.5" fill="#c9a45a" /><circle cx="15" cy="6" r="3.6" fill="#8e2420" stroke="#e8b04a" /></g>
          <circle cx="15" cy="22" r="2.2" fill="#e8b04a" />
        </svg>
      </button>
      {hint && <span className="lever-hint" role="note">Pull for sound</span>}
    </span>
  );
}

function Bell() {
  const sound = useStore(s => s.sound);
  const toggle = useStore(s => s.toggleSound);
  return (
    <button className="bell" aria-pressed={sound} aria-label={sound ? 'Sound on' : 'Sound off'} title={sound ? 'Sound on' : 'Sound off'}
      onClick={() => { toggle(); if (!sound) setTimeout(() => play('ui-select'), 30); }}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M12 2a2 2 0 0 1 2 2v.6A7 7 0 0 1 19 11v4l2 3H3l2-3v-4a7 7 0 0 1 5-6.4V4a2 2 0 0 1 2-2zm-2.5 18h5a2.5 2.5 0 0 1-5 0z" />
        {!sound && <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2" />}
      </svg>
    </button>
  );
}

export function TopBar() {
  const address = useStore(s => s.address);
  const watch = useStore(s => s.watch);
  const doConnect = useConnect();
  const height = useChainHeight();
  const adena = useStore(s => s.adena);
  useEffect(() => {
    if (!adena) return;
    onAccountChange(a => useStore.getState().setAddress(a || null));
    // Returning players: reconnect silently if Adena already trusts this site.
    silentAccount().then(acct => { if (acct && !useStore.getState().address) useStore.getState().setAddress(acct.address); });
  }, [adena]); // retried once Adena turns up late
  return (
    <header className="topbar">
      <NavLink to="/" className="mark"><img src="/brand/mark-bare.svg" alt="" width="30" height="30" /><span>Cellar<i>break</i></span></NavLink>
      <nav aria-label="Main">
        <NavLink to="/cellar">Cellar</NavLink>
        <NavLink to="/codex">Codex</NavLink>
        <NavLink to="/wanted">Wanted</NavLink>
        <NavLink to="/hall">Hall of Heists</NavLink>
        <NavLink to="/agents">Agents</NavLink>
      </nav>
      <div className="right">
        <span className={`chain-dot ${height.isError ? 'dark' : ''}`} role="img"
          aria-label={height.isError ? 'Onyx is not answering' : `Onyx live at block ${height.data ?? '…'}`}
          title={height.isError ? 'Onyx is not answering' : `Onyx, block ${height.data ?? '…'}`} />
        {FEATURES.score ? <Lever /> : <Bell />}
        {address
          ? <NavLink to={`/profile/${address}`} className="btn btn-oak">{short(address)}</NavLink>
          : <button className="btn btn-oak" onClick={doConnect}>{adena ? 'Connect Adena' : 'Get Adena'}</button>}
        {!address && watch && <NavLink to={`/profile/${watch}`} className="btn btn-ghost">Watching {short(watch)}</NavLink>}
      </div>
    </header>
  );
}

/** Shown wherever live data is expected and Onyx can't be reached. Never fake data. */
export function DarkCellar() {
  const height = useChainHeight();
  if (!height.isError) return null;
  return (
    <div className="dark-notice" role="status">
      <span className="chain-dot dark" aria-hidden="true" />
      <p>The cellar's dark: Onyx isn't answering. Live numbers will come back when it does.</p>
    </div>
  );
}

type Cmd = { label: string; hint?: string; run(): void };

export function CommandPalette({ extra = [] }: { extra?: Cmd[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const doConnect = useConnect();
  const all = useMemo<Cmd[]>(() => [
    ...extra,
    { label: 'Go to the cellar', hint: 'G C', run: () => nav('/cellar') },
    ...LEVELS.map(l => ({ label: `Open ${l.title}`, hint: `cask ${l.order}`, run: () => nav(`/cask/${l.slug}`) })),
    { label: 'Open the codex', run: () => nav('/codex') },
    { label: 'Wanted board', run: () => nav('/wanted') },
    { label: 'Hall of heists', run: () => nav('/hall') },
    { label: 'Agent mode', run: () => nav('/agents') },
    { label: 'Connect Adena', run: doConnect },
    { label: 'Toggle sound', run: () => useStore.getState().toggleSound() },
  ], [extra, nav]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all.filter(c => c.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o); setQ(''); setSel(0); }
      if (e.key === 'Escape') setOpen(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  if (!open) return null;
  const run = (c?: Cmd) => { if (!c) return; setOpen(false); play('ui-click'); c.run(); };
  return (
    <div className="palette-backdrop" onClick={() => setOpen(false)}>
      <div className="palette" role="dialog" aria-label="Commands" onClick={e => e.stopPropagation()}>
        <input ref={input} value={q} placeholder="Type a command" aria-label="Command" role="combobox" aria-expanded="true" aria-controls="palette-list"
          onChange={e => { setQ(e.target.value); setSel(0); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, list.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); }
            if (e.key === 'Enter') run(list[sel]);
          }} />
        <ul id="palette-list" role="listbox">
          {list.map((c, i) => (
            <li key={c.label}><button role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => run(c)}>{c.label}{c.hint && <small>{c.hint}</small>}</button></li>
          ))}
          {list.length === 0 && <li style={{ padding: 16, color: 'var(--ash)' }}>No command by that name.</li>}
        </ul>
      </div>
    </div>
  );
}
