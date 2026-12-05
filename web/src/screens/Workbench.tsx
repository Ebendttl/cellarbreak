// The Workbench: Case File (left), editor (centre), Ledger (right).
// Flow: Get instance → Deploy your realm (Onyx parks it until its approver
// enables it) → Run the exploit → Claim. Every signature is previewed first.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GNOWEB_URL, HUB, levelBySlug, levelPath, type Level } from '../config';
import { useInstance, useLevelSource, useMyStats, useRealm, useSeals, useSolved } from '../chain/hooks';
import { nextFreePath, pkgStatus, qeval, qfile } from '../chain/rpc';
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
  const adenaReady = useStore(s => s.adena);
  const viewer = useViewer();
  const push = useStore(s => s.push);
  const update = useStore(s => s.update);
  const connect = useConnect();
  const source = useLevelSource(level);
  const instance = useInstance(level, viewer);
  const realm = useRealm(level, address);
  const solved = useSolved(level, address);

  // Everything below the editor is derived from the chain on every open: the
  // instance, the newest attacker realm, and whether the hub has the solve.
  // Only an in-flight signature ('submitting') lives in memory.
  const [deploy, setDeploy] = useState<DeployState | null>(null);
  const [playAgain, setPlayAgain] = useState(false);
  const edited = useRef(false);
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

  useEffect(() => { // drop what older builds kept in storage
    try { Object.keys(localStorage).filter(k => k.startsWith('th.deploy.')).forEach(k => localStorage.removeItem(k)); } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    if (!address) { setDeploy(null); return; }
    if (realm.data === undefined) return;
    setDeploy(d => d?.status === 'submitting' ? d
      : realm.data ? { path: realm.data.path, status: realm.data.status === 'live' ? 'live' : 'parked', since: d?.path === realm.data.path ? d.since : Date.now() } : null);
  }, [address, realm.data]);
  // Open the player's own deployed exploit in the editor, unless they've started typing.
  useEffect(() => {
    const path = realm.data?.status === 'live' ? realm.data.path : null;
    if (!path || edited.current) return;
    let gone = false;
    qfile(`${path}/heist.gno`).then(body => { if (!gone && !edited.current) setCode(body); }).catch(() => { /* keep the starter */ });
    return () => { gone = true; };
  }, [realm.data]);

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
        } else if (st === 'absent') {
          // The chain never saw it: fall back to the newest realm it does have.
          const r = realm.data;
          setDeploy(r ? { path: r.path, status: r.status === 'live' ? 'live' : 'parked', since: Date.now() } : null);
        }
      } catch { /* keep waiting; the dark-cellar notice covers outages */ }
    }, 2500);
    return () => clearInterval(t);
  }, [deploy, push, realm.data]);

  const hasInstance = instance.data !== null && instance.data !== undefined;
  const robbed = !!address && solved.data === true && !playAgain;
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
      setRan(false); setPlayAgain(true);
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
      qc.invalidateQueries({ queryKey: ['realm', level.slug] });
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
    const wasSolved = solved.data === true; // a first solve may earn a new title
    const id = push('pending', `${level.slug}.Check(): presenting your claim`);
    try {
      const r = await call(address!, levelPath(level.slug), 'Check', [], '', memo('claim', level.slug));
      if (!r.ok) return fail(id, 'Check', r);
      ok(id, 'Check', r);
      const hasIt = await qeval<boolean>(HUB, `HasSolved("${address}", "${level.slug}")`);
      if (!hasIt) {
        update(id, 'info', `Check: ${r.detail ?? 'not yet'}`);
        setMood('neutral'); setLine(r.detail ? r.detail.replace(/^\("|" string\)$/g, '') : 'Not yet. The lock still holds.');
        return;
      }
      await qc.invalidateQueries({ queryKey: ['solves'] });
      await qc.invalidateQueries({ queryKey: ['solved', level.slug] });
      nav(`/heist/${level.slug}`, { state: { ...runStats.current, claimHash: r.hash, path: deploy?.path, fresh: !wasSolved } });
    } catch (e) { update(id, 'error', `Check: ${(e as Error).message}`); } finally { setBusy(null); }
  }

  // What the next step is, and its exact signed message for the dry-run preview.
  const next: Step | null = !address || robbed ? null : !hasInstance ? 'instance' : !deploy || deploy.status === 'failed' ? 'deploy'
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
            <span>{address ? `gno.land/r/${short(address)}/${deploy ? pkgName(deploy.path) : `heist${String(level.order).padStart(2, '0')}`}` : 'your attacker realm'}</span>
            <span className="keys"><kbd>{MOD}</kbd> <kbd>↵</kbd> next step <kbd>{MOD}</kbd> <kbd>K</kbd> commands</span>
          </div>
          <div className="editor-wrap">
            <Editor value={code} onChange={v => { edited.current = true; setCode(v ?? ''); }} language="gno" theme="cellar" beforeMount={registerGno}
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

          {robbed && <Robbed level={level} address={address!} busy={!!busy} realmPath={realm.data?.path}
            onReplay={() => nav(`/heist/${level.slug}`, { state: { path: deploy?.path } })}
            onAgain={() => act('instance')} onLook={() => setPlayAgain(true)} />}

          {/* The current step, always in view. */}
          {!robbed && <div className="next-step">
            {!address && <button className="btn btn-brass" onClick={connect}>{adenaReady ? 'Connect Adena' : 'Get Adena'}</button>}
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
          </div>}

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

          {address && !robbed && (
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
          {address && hasInstance && !robbed && <button className="reset-link" disabled={!!busy} onClick={() => act('instance')}>Reset this instance</button>}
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

/** A cask this player has already robbed: their seal, their numbers, a replay and a fresh start. */
function Robbed({ level, address, busy, realmPath, onReplay, onAgain, onLook }: { level: Level; address: string; busy: boolean; realmPath?: string; onReplay(): void; onAgain(): void; onLook(): void }) {
  const seals = useSeals(address);
  const stats = useMyStats(level, address);
  // Realm size straight from the chain when the indexer has no tagged deploy.
  const onChain = useQuery({ queryKey: ['realmsize', realmPath], enabled: !!realmPath && !stats.data?.bytes, queryFn: async () => (await qfile(`${realmPath}/heist.gno`)).length });
  const bytes = stats.data?.bytes ?? onChain.data;
  const seal = seals.data?.[level.title];
  return (
    <div className="robbed" role="status">
      {seal && <img className="robbed-seal" src={seal} alt={`Your seal for ${level.title}`} />}
      <div>
        <h3>Robbed</h3>
        <dl className="rows">
          <div><dt>your gas</dt><dd>{stats.data?.gas ? stats.data.gas.toLocaleString('en-US') : stats.isLoading ? '…' : 'not recorded'}</dd></div>
          <div><dt>your realm</dt><dd>{bytes ? `${bytes.toLocaleString('en-US')} bytes` : stats.isLoading ? '…' : 'not recorded'}</dd></div>
        </dl>
        <button className="btn btn-brass" onClick={onReplay}>Replay the heist</button>
        <div className="robbed-more">
          <button className="btn btn-ghost" disabled={busy} onClick={onAgain}>Reset and play again</button>
          <button className="reset-link" onClick={onLook}>Look at the workbench</button>
        </div>
      </div>
    </div>
  );
}
