// The Workbench: Case File (left), editor (centre), Ledger (right).
// Flow: Get instance → Deploy your realm (Onyx parks it until its approver
// enables it) → Run the exploit → Claim. Every signature is previewed first.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { useQueryClient } from '@tanstack/react-query';
import { GNOWEB_URL, HUB, levelBySlug, levelPath, type Level } from '../config';
import { useInstance, useLevelSource } from '../chain/hooks';
import { nextFreePath, pkgStatus, qeval } from '../chain/rpc';
import { addPackage, call, hasAdena, type TxResult } from '../chain/adena';
import { memo } from '../chain/indexer';
import { useStore, useViewer } from '../state/store';
import { Candles } from '../ui/Candles';
import { GoldCounter } from '../ui/GoldCounter';
import { Terminal } from '../ui/Terminal';
import { Barkeep, type Mood } from '../ui/Barkeep';
import { DarkCellar, short, useConnect } from '../ui/Shell';
import { bark } from '../ui/barks';
import { registerGno } from '../editor/gno';
import { cork, play } from '../audio/sfx';
import { MOD } from '../ui/keys';

type Step = 'instance' | 'deploy' | 'run' | 'claim';
type DeployState = { path: string; status: 'submitting' | 'parked' | 'live' | 'failed'; since: number };
type Preview = { step: Step; title: string; what: string; message: object; go(): void };

const pkgName = (path: string) => path.split('/').pop()!;
const exportedRuns = (code: string) => [...code.matchAll(/^func\s+([A-Z]\w*)\s*\(\s*cur\s+realm\s*\)/gm)].map(m => m[1]);
const storeKey = (slug: string, addr: string) => `th.deploy.${slug}.${addr}`;

function fmt(stat: { value: unknown; format?: string }) {
  if (stat.format === 'ugnot' && typeof stat.value === 'number') return `${(stat.value / 1e6).toFixed(6)} GNOT`;
  if (stat.format === 'address' && typeof stat.value === 'string') return short(stat.value);
  return typeof stat.value === 'number' ? stat.value.toLocaleString('en-US') : String(stat.value);
}

export function Workbench() {
  const { slug = '' } = useParams();
  const level = levelBySlug(slug);
  if (!level) return <section className="screen"><h1>No such cask</h1><p className="lede"><Link to="/cellar">Back to the cellar</Link></p></section>;
  return <Bench key={level.slug} level={level} />;
}

function Bench({ level }: { level: Level }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const address = useStore(s => s.address);
  const viewer = useViewer();
  const push = useStore(s => s.push);
  const update = useStore(s => s.update);
  const connect = useConnect();
  const source = useLevelSource(level);
  const instance = useInstance(level, viewer);

  const [deploy, setDeploy] = useState<DeployState | null>(null);
  const loadedFor = useRef<string | null>(null); // whose stored deploy has been read
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<Step | null>(null);
  const [mood, setMood] = useState<Mood>('neutral');
  const [line, setLine] = useState(level.lore.split('. ')[0] + '.');
  const [send, setSend] = useState(level.slug === 'tipjar' ? '10000ugnot' : '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [runFn, setRunFn] = useState('Run');
  const [ran, setRan] = useState(false);
  const runStats = useRef<{ gas?: number; bytes?: number }>({});
  useEffect(() => { play('parchment-flip', { volume: 0.5 }); }, []);
  // Flash the ledger when the chain reports a change to the instance.
  const stamp = JSON.stringify(instance.data ?? null);
  const [flash, setFlash] = useState(0);
  const lastStamp = useRef(stamp);
  useEffect(() => {
    if (lastStamp.current !== stamp && instance.data) setFlash(f => f + 1);
    lastStamp.current = stamp;
  }, [stamp, instance.data]);

  // Starter code, personalised once we know who the player is and where their realm will live.
  useEffect(() => {
    if (code) return;
    const me = address ?? 'g1yourAddressGoesHere000000000000000000';
    const pkg = `heist${String(level.order).padStart(2, '0')}`;
    setCode(level.starter.replaceAll('{ME}', me).replaceAll('{LEVEL}', levelPath(level.slug)).replaceAll('{PKG}', pkg));
  }, [address, level, code]);

  // Persist only what the chain has confirmed. 'submitting' lives in memory: a
  // cancelled or rejected signature must leave nothing behind after a refresh.
  useEffect(() => {
    if (!address || loadedFor.current !== address) return; // don't clobber storage before it's read
    const key = storeKey(level.slug, address);
    try {
      if (deploy && (deploy.status === 'parked' || deploy.status === 'live')) localStorage.setItem(key, JSON.stringify(deploy));
      else localStorage.removeItem(key);
    } catch { /* private mode */ }
  }, [deploy, address, level.slug]);

  // When the player is known, restore their stored deploy and reconcile it with
  // the chain: live stays live, inert is parked, a path the chain has never seen
  // is dropped. A stored 'submitting' (older builds) is never trusted.
  useEffect(() => {
    loadedFor.current = address;
    if (!address) { setDeploy(null); return; }
    let stored: DeployState | null = null;
    try { stored = JSON.parse(localStorage.getItem(storeKey(level.slug, address)) ?? 'null'); } catch { /* ignore */ }
    if (!stored || (stored.status !== 'parked' && stored.status !== 'live')) {
      try { localStorage.removeItem(storeKey(level.slug, address)); } catch { /* ignore */ }
      setDeploy(null);
      return;
    }
    setDeploy(stored);
    let gone = false;
    pkgStatus(stored.path).then(st => {
      if (gone) return;
      if (st === 'absent') setDeploy(null);
      else setDeploy({ ...stored!, status: st === 'live' ? 'live' : 'parked' });
    }).catch(() => { /* Onyx unreachable: keep it; the dark-cellar notice covers it */ });
    return () => { gone = true; };
  }, [address, level.slug]);

  // While Onyx has the realm parked, poll its status: this is the "waiting for approval" moment.
  useEffect(() => {
    if (!deploy || deploy.status !== 'parked') return;
    const t = setInterval(async () => {
      try {
        const st = await pkgStatus(deploy.path);
        if (st === 'live') {
          setDeploy(d => d && { ...d, status: 'live' });
          push('ok', `${deploy.path} is live: the approver stamped your papers`);
          play('lock-click'); setMood('amused'); setLine("Papers in order. Your realm's open for business.");
        }
      } catch { /* keep waiting; the dark-cellar notice covers outages */ }
    }, 2500);
    return () => clearInterval(t);
  }, [deploy, push]);

  const hasInstance = instance.data !== null && instance.data !== undefined;
  const gold = instance.data?.find(s => s.gold);
  const target = level.slug === 'ledger' || level.slug === 'impostor' ? 1_000_000 : undefined;
  const runs = useMemo(() => exportedRuns(code), [code]);
  useEffect(() => { if (runs.length && !runs.includes(runFn)) setRunFn(runs[0]); }, [runs, runFn]);

  const fail = (id: number, what: string, r: TxResult) => {
    const why = r.detail || r.message || 'unknown error';
    update(id, 'error', `${what}: ${why}`);
    setMood('alarmed');
    setLine(`${bark('panic')} Your realm panicked: ${why}`);
    play('ui-error');
  };
  const ok = (id: number, what: string, r: TxResult) =>
    update(id, 'ok', `${what}${r.hash ? ` ${r.hash.slice(0, 10)}` : ''}${r.gasUsed ? `, gas ${r.gasUsed.toLocaleString('en-US')}` : ''}${r.height ? `, block ${r.height}` : ''}`);

  async function doInstance() {
    setBusy('instance');
    const id = push('pending', `${level.slug}.Instance(): asking the Barkeep for a fresh cask`);
    try {
      const r = await call(address!, levelPath(level.slug), 'Instance', [], '', memo('instance', level.slug));
      if (!r.ok) return fail(id, 'Instance', r);
      ok(id, 'Instance', r); cork(); play('ledger-open', { volume: 0.6 }); setMood('neutral'); setLine('Fresh cask, fresh lock. Go on, then.');
      await qc.invalidateQueries({ queryKey: ['instance', level.slug] });
    } catch (e) { update(id, 'error', `Instance: ${(e as Error).message}`); } finally { setBusy(null); }
  }

  async function doDeploy() {
    setBusy('deploy');
    const id = push('pending', 'Finding a free path for your realm…');
    try {
      const path = await nextFreePath(address!, level.order);
      const body = code.replace(/^package\s+\w+/m, `package ${pkgName(path)}`).replaceAll(/g1yourAddressGoesHere0+/g, address!);
      const files = [{ name: 'heist.gno', body }, { name: 'gnomod.toml', body: `module = "${path}"\ngno = "0.9"\n` }];
      runStats.current.bytes = body.length;
      update(id, 'pending', `addpkg ${path}: waiting for your signature`);
      play('quill', { volume: 0.6 });
      setDeploy({ path, status: 'submitting', since: Date.now() });
      const r = await addPackage(address!, path, files, memo('deploy', level.slug));
      if (!r.ok) { setDeploy(null); return fail(id, 'Deploy', r); }
      ok(id, `addpkg ${pkgName(path)}`, r);
      const st = await pkgStatus(path).catch(() => 'inert' as const);
      setDeploy({ path, status: st === 'live' ? 'live' : 'parked', since: Date.now() });
      if (st !== 'live') { push('info', 'Onyx parked your realm; its approver type-checks every new package before it goes live'); setLine("The clerk's reading your papers. Onyx checks every new realm before it opens."); }
      else { play('lock-click'); setLine("Papers in order. Your realm's open for business."); }
    } catch (e) {
      update(id, 'error', `Deploy: ${(e as Error).message}`);
      setDeploy(d => (d?.status === 'submitting' ? null : d));
    } finally { setBusy(null); }
  }

  async function doRun() {
    setBusy('run');
    const id = push('pending', `${pkgName(deploy!.path)}.${runFn}(): waiting for your signature`);
    try {
      const r = await call(address!, deploy!.path, runFn, [], send, memo('run', level.slug));
      if (!r.ok) return fail(id, runFn, r);
      ok(id, `${pkgName(deploy!.path)}.${runFn}`, r);
      runStats.current.gas = r.gasUsed;
      setRan(true);
      play('lock-tumbler'); setMood('neutral'); setLine('Something shifted in the cask. Best check.');
      await qc.invalidateQueries({ queryKey: ['instance', level.slug] });
    } catch (e) { update(id, 'error', `${runFn}: ${(e as Error).message}`); } finally { setBusy(null); }
  }

  async function doClaim() {
    setBusy('claim');
    const id = push('pending', `${level.slug}.Check(): presenting your claim`);
    try {
      const r = await call(address!, levelPath(level.slug), 'Check', [], '', memo('claim', level.slug));
      if (!r.ok) return fail(id, 'Check', r);
      ok(id, 'Check', r);
      const solved = await qeval<boolean>(HUB, `HasSolved("${address}", "${level.slug}")`);
      if (!solved) {
        update(id, 'info', `Check: ${r.detail ?? 'not yet'}`);
        setMood('neutral'); setLine(r.detail ? r.detail.replace(/^\("|" string\)$/g, '') : 'Not yet. The lock still holds.');
        return;
      }
      await qc.invalidateQueries({ queryKey: ['solves'] });
      nav(`/heist/${level.slug}`, { state: { ...runStats.current, claimHash: r.hash, path: deploy?.path } });
    } catch (e) { update(id, 'error', `Check: ${(e as Error).message}`); } finally { setBusy(null); }
  }

  // What the next step is, and its exact signed message for the dry-run preview.
  const next: Step | null = !address ? null : !hasInstance ? 'instance' : !deploy || deploy.status === 'failed' ? 'deploy'
    : deploy.status !== 'live' ? null : ran ? 'claim' : 'run';
  const previews: Record<Step, () => Preview> = {
    instance: () => ({ step: 'instance', title: 'Get an instance', what: `Creates your own ${level.title} on Onyx. Nobody else can touch it.`,
      message: { type: '/vm.m_call', caller: address, pkg_path: levelPath(level.slug), func: 'Instance', args: [], send: '' }, go: doInstance }),
    deploy: () => ({ step: 'deploy', title: 'Deploy your realm', what: `Publishes the code in the editor as a realm under gno.land/r/${address}/. Onyx parks it until its approver type-checks it, usually seconds.`,
      message: { type: '/vm.m_addpkg', creator: address, package: { path: `gno.land/r/${address}/heist${String(level.order).padStart(2, '0')}…`, files: ['heist.gno', 'gnomod.toml'] } }, go: doDeploy }),
    run: () => ({ step: 'run', title: 'Run the exploit', what: `Calls ${runFn} on your realm as you. Your realm then calls the cask.`,
      message: { type: '/vm.m_call', caller: address, pkg_path: deploy?.path, func: runFn, args: [], send }, go: doRun }),
    claim: () => ({ step: 'claim', title: 'Claim the cask', what: `Asks the cask to check its own lock. If you've won, it reports the heist to the hub and you earn a wax seal.`,
      message: { type: '/vm.m_call', caller: address, pkg_path: levelPath(level.slug), func: 'Check', args: [], send: '' }, go: doClaim }),
  };
  const act = (s: Step) => { play('ui-click'); setPreview(previews[s]()); };

  // ⌘↵ runs the next step; H blows out the next candle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, .monaco-editor');
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); if (next) act(next); }
      if (!typing && e.key.toLowerCase() === 'h') {
        const s = useStore.getState(); const n = s.blown[level.slug] ?? 0;
        if (n < 3) s.blow(level.slug, n + 1);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const waiting = deploy?.status === 'parked';
  // Tick once a second while parked so "Parked for Ns" counts up.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  const watching = !address && viewer;

  return (
    <section className="bench-screen" aria-labelledby="bench-h">
      <DarkCellar />
      <div className="bench">
        {/* Case File */}
        <article className="casefile" aria-labelledby="bench-h"
          onPointerMove={e => {
            // Candle flames lean away from the cursor.
            const el = e.currentTarget.querySelector<HTMLElement>('.candles');
            if (!el) return;
            const r = el.getBoundingClientRect();
            const dx = (r.left + r.width / 2 - e.clientX) / Math.max(120, r.width);
            el.style.setProperty('--lean', `${Math.max(-1, Math.min(1, dx)) * 14}deg`);
          }}
          onPointerLeave={e => e.currentTarget.querySelector<HTMLElement>('.candles')?.style.setProperty('--lean', '0deg')}>
          <p className="no">Cask {['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][level.order]}</p>
          <h1 id="bench-h">{level.title}</h1>
          <blockquote>{level.lore}</blockquote>
          <p className="by">the Barkeep</p>
          <h2>The lock</h2>
          <p className="src-note">{level.file}, read from Onyx. <a href={`${GNOWEB_URL}${levelPath(level.slug).replace('gno.land', '')}$source&file=${level.file}`} target="_blank" rel="noreferrer">View on gnoweb</a></p>
          <pre className="source" tabIndex={0} aria-label={`${level.file} source`}>
            {source.data ?? (source.isError ? 'The cellar is dark; the source will load when Onyx answers.' : 'Fetching the lock…')}
          </pre>
          <Candles slug={level.slug} hints={level.hints} />
          <p className="docs">Field notes: <a href={level.docs} target="_blank" rel="noreferrer">{level.qc} in the review guide</a></p>
        </article>

        {/* The editor */}
        <div className="editor-pane">
          <div className="editor-head">
            <span>{address ? `gno.land/r/${short(address)}/heist${String(level.order).padStart(2, '0')}` : 'your attacker realm'}</span>
            <span className="keys"><kbd>{MOD}</kbd> <kbd>↵</kbd> next step <kbd>{MOD}</kbd> <kbd>K</kbd> commands</span>
          </div>
          <div className="editor-wrap">
            <Editor value={code} onChange={v => setCode(v ?? '')} language="gno" theme="cellar" beforeMount={registerGno}
              loading={<p className="editor-loading">Sharpening the quill…</p>}
              options={{ fontFamily: 'Victor Mono, monospace', fontSize: 14, fontLigatures: true, minimap: { enabled: false }, scrollBeyondLastLine: false, wordWrap: 'on', tabSize: 4, renderLineHighlight: 'line', padding: { top: 12 } }} />
          </div>
          <p className="mobile-note">The workbench is made for a keyboard. On a phone you can read the case file and watch the ledger; open it on a desktop to write your realm.</p>
        </div>

        {/* The Ledger */}
        <aside className="ledger-pane" aria-label="Ledger">
          <div className="leather" key={flash} data-flash={flash > 0 || undefined}>
            <h2>{watching ? <>Their instance<span className="who">watching {short(viewer!)}</span></> : 'Your instance'}</h2>
            {!viewer && <p className="dim">Connect Adena to open your own instance, or watch someone else's from the title screen.</p>}
            {viewer && instance.data === null && <p className="dim">No instance yet. {address ? 'Get one to begin.' : ''}</p>}
            {gold && <GoldCounter value={Number(gold.value)} target={target} label={gold.label} format={gold.format === 'ugnot' ? n => (n / 1e6).toFixed(3) : undefined} />}
            {instance.data && (
              <dl className="rows">
                {instance.data.filter(s => !s.gold).map(s => <div key={s.label}><dt>{s.label}</dt><dd>{fmt(s)}</dd></div>)}
                <div><dt>goal</dt><dd>{level.goal}</dd></div>
                {deploy && <div><dt>realm</dt><dd>{pkgName(deploy.path)} ({deploy.status})</dd></div>}
              </dl>
            )}
          </div>

          {/* The current step, always in view. */}
          <div className="next-step">
            {!address && <button className="btn btn-brass" onClick={connect}>{hasAdena() ? 'Connect Adena' : 'Get Adena'}</button>}
            {address && next === 'instance' && <button className="btn btn-brass" disabled={!!busy} onClick={() => act('instance')}>Get instance</button>}
            {address && next === 'deploy' && <button className="btn btn-brass" disabled={!!busy} onClick={() => act('deploy')}>Deploy your realm</button>}
            {address && next === 'run' && (
              <div className="run-row">
                {runs.length > 1 && <select aria-label="Function to run" value={runFn} onChange={e => setRunFn(e.target.value)}>{runs.map(f => <option key={f}>{f}</option>)}</select>}
                {level.slug === 'tipjar' && <input className="send" aria-label="Coins to send with the run" value={send} onChange={e => setSend(e.target.value)} />}
                <button className="btn btn-brass" disabled={!!busy} onClick={() => act('run')}>Run the exploit</button>
              </div>
            )}
            {address && next === 'claim' && <button className="btn btn-brass" disabled={!!busy} onClick={() => act('claim')}>Claim the cask</button>}
            {address && next && <p className="hint-key"><kbd>{MOD}</kbd> <kbd>↵</kbd></p>}
          </div>

          {waiting && (
            <div className="approval" role="status">
              <span className="pending-seal" aria-hidden="true" />
              <div>
                <b>Waiting for approval</b>
                <p>Onyx parks every new realm until its approver type-checks it. Parked for {Math.round((Date.now() - deploy!.since) / 1000)}s. If it's still parked after a minute, the code probably doesn't compile: fix it and deploy again.</p>
              </div>
            </div>
          )}

          <Terminal />

          {address && (
            <div className="other-steps" aria-label="Other steps">
              {next !== 'deploy' && hasInstance && <button className="btn btn-ghost" disabled={!!busy || waiting} onClick={() => act('deploy')}>{deploy ? 'Redeploy' : 'Deploy'}</button>}
              {next !== 'run' && deploy?.status === 'live' && <button className="btn btn-ghost" disabled={!!busy} onClick={() => act('run')}>Run again</button>}
              {next !== 'claim' && hasInstance && <button className="btn btn-ghost" disabled={!!busy} onClick={() => act('claim')}>Claim</button>}
            </div>
          )}

          <div className="bark small">
            <Barkeep mood={mood} size={56} />
            <p>“{line}”</p>
          </div>
          {address && hasInstance && <button className="reset-link" disabled={!!busy} onClick={() => act('instance')}>Reset this instance</button>}
        </aside>
      </div>

      {preview && (
        <div className="palette-backdrop" onClick={() => setPreview(null)}>
          <div className="dryrun" role="dialog" aria-labelledby="dry-h" onClick={e => e.stopPropagation()}>
            <h2 id="dry-h">Dry run: {preview.title}</h2>
            <p>{preview.what}</p>
            <pre>{JSON.stringify(preview.message, null, 2)}</pre>
            <p className="dim">Adena will show you this message to sign. Nothing is sent until you approve it there.</p>
            <div className="actions">
              <button className="btn btn-ghost" onClick={() => setPreview(null)}>Cancel</button>
              <button className="btn btn-brass" autoFocus onClick={() => { const p = preview; setPreview(null); p.go(); }}>Sign in Adena</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
