// The Heist: a 5-6 s skippable cinematic after a successful claim, then the
// Zachtronics-style card: your gas and code size against every recorded solve.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HUB, PAYOUT, levelBySlug, type Level } from '../config';
import { fetchSeal, qeval } from '../chain/rpc';
import { deploys, runs } from '../chain/indexer';
import { useStore, useViewer, reducedMotion } from '../state/store';
import { FEATURES } from '../features';
import { GoldCounter } from '../ui/GoldCounter';
import { useSolves } from '../chain/hooks';
import { newTitleAt, titleFor } from '../ui/titles';
import { CUT, CutLedger, CutLock, CutStage, STAMP_AT, phaseAt } from './heistCut';
import { Barkeep } from '../ui/Barkeep';
import { bark } from '../ui/barks';
import { short } from '../ui/Shell';
import { coinLadder, cork, play } from '../audio/sfx';

type Phase = 'lock' | 'burst' | 'coins' | 'seal' | 'bark' | 'card';
const TIMELINE: [Phase, number][] = [['lock', 0], ['burst', 1000], ['coins', 1700], ['seal', 3700], ['bark', 4800], ['card', 6200]];

export function Heist() {
  const { slug = '' } = useParams();
  const level = levelBySlug(slug);
  if (!level) return <section className="screen"><h1>No such cask</h1></section>;
  return <HeistScene level={level} />;
}

function HeistScene({ level }: { level: Level }) {
  const viewer = useViewer();
  const loc = useLocation();
  const mine = (loc.state ?? {}) as { gas?: number; bytes?: number; claimHash?: string; path?: string; fresh?: boolean };
  const tally = useSolves(viewer);
  const casks = tally.data?.length ?? 0;
  const earned = mine.fresh ? newTitleAt(casks) : null;
  const [phase, setPhase] = useState<Phase>(reducedMotion() ? 'card' : 'lock');
  const [take, setTake] = useState(0); // bumping it replays the cinematic
  const solved = useQuery({ queryKey: ['solved', level.slug, viewer], enabled: !!viewer, queryFn: () => qeval<boolean>(HUB, `HasSolved("${viewer}", "${level.slug}")`) });
  const seal = useQuery({ queryKey: ['seal', level.slug, viewer], enabled: !!viewer && solved.data === true, queryFn: () => fetchSeal(viewer!, level.slug) });
  const tapped = useMemo(() => bark('tapped'), []);
  const line = earned ? `From tonight they call you the ${earned}.` : tapped;

  // The timeline. Skipping jumps straight to the card.
  useEffect(() => {
    if (phase === 'card' && take === 0 && !(FEATURES.directorsCut && reducedMotion())) return;
    setPhase('lock');
    if (FEATURES.directorsCut) { // the cut keeps its own clock; only Esc/Enter is needed here
      const skip = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') setPhase('card'); };
      addEventListener('keydown', skip);
      return () => removeEventListener('keydown', skip);
    }
    const timers = TIMELINE.slice(1).map(([p, at]) => setTimeout(() => setPhase(p), at));
    const skip = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') setPhase('card'); };
    addEventListener('keydown', skip);
    return () => { timers.forEach(clearTimeout); removeEventListener('keydown', skip); };
  }, [take]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (FEATURES.directorsCut) return; // the cut plays its own foley in time with its beats
    if (phase === 'lock') play('lock-tumbler');
    if (phase === 'burst') { play('cask-burst'); cork(); if (FEATURES.score && useStore.getState().sound) import('../audio/score').then(s => s.sting()); }
    if (phase === 'seal') play('plank-thud');
  }, [phase]);

  if (viewer && solved.data === false) {
    return <section className="screen"><h1>Not yet</h1><p className="lede">The hub has no record of {short(viewer)} tapping {level.title}. <Link to={`/cask/${level.slug}`}>Back to the workbench</Link></p></section>;
  }

  const shaking = phase === 'burst' || phase === 'seal';
  return (
    <section className={`heist ${shaking ? 'shake' : ''} phase-${phase}`} aria-labelledby="heist-h">
      <h1 id="heist-h" className="sr-only">{level.title} robbed</h1>
      {phase !== 'card' && <button className="btn btn-ghost skip-cine" onClick={() => setPhase('card')}>Skip <kbd>Esc</kbd></button>}
      {phase !== 'card' && FEATURES.directorsCut && <DirectorsCut key={take} level={level} seal={seal.data ?? null} line={line} onDone={() => setPhase('card')} />}
      {phase !== 'card' && !FEATURES.directorsCut && (
        <div className="stage" aria-hidden="true">
          <Cask phase={phase} />
          {(phase === 'coins' || phase === 'seal' || phase === 'bark') && <CoinBurst />}
          <div className="stage-gold">
            <GoldCounter value={phase === 'lock' || phase === 'burst' ? 0 : PAYOUT[level.slug] ?? 1} target={1} label="" />
          </div>
          {(phase === 'seal' || phase === 'bark') && seal.data && <img className="stamp" src={seal.data} alt="" />}
          {phase === 'bark' && (
            <div className="bark cine"><Barkeep mood="amused" size={84} /><p>“{line}”</p></div>
          )}
        </div>
      )}
      {phase === 'card' && <Card level={level} viewer={viewer} seal={seal.data ?? null} mine={mine} line={line} title={titleFor(casks)} onReplay={() => setTake(t => t + 1)} />}
    </section>
  );
}

/** The director's cut (screens/heistCut.tsx): lock, slow-motion tumblers, the
 *  head breaking into boards, coins into the ledger, the seal stamped. */
function DirectorsCut({ level, seal, line, onDone }: { level: Level; seal: string | null; line: string; onDone(): void }) {
  const hold = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('hold')) || null : null;
  const reduced = reducedMotion();
  const [t0] = useState(() => performance.now());
  const [ms, setMs] = useState(hold ?? (reduced ? 600 : 0));
  useEffect(() => {
    if (hold !== null) return;
    if (reduced) { // three still frames: the lock, the break, the seal
      const seq = [600, 2300, 4600];
      const timers = [setTimeout(() => setMs(seq[1]), 1500), setTimeout(() => setMs(seq[2]), 3000), setTimeout(onDone, 4500)];
      return () => timers.forEach(clearTimeout);
    }
    play('lock-tumbler', { rate: 0.8 });
    const timers = [...CUT.map(([, at]) => at), STAMP_AT].map(at => setTimeout(() => setMs(at), at));
    timers.push(setTimeout(() => { play('cask-burst'); cork(); if (FEATURES.score && useStore.getState().sound) import('../audio/score').then(s => s.sting()); }, 1500));
    timers.push(setTimeout(() => play('plank-thud'), STAMP_AT));
    timers.push(setTimeout(onDone, 6600));
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const phase = phaseAt(ms);
  const stamped = ms >= STAMP_AT;
  return (
    <div className={`cut phase-${phase} ${stamped ? 'stamped' : ''} ${reduced ? 'still' : ''}`} aria-hidden="true">
      <CutStage t0={t0} hold={reduced ? ms : hold} reduced={reduced} />
      <CutLock phase={phase} />
      <CutLedger phase={phase} />
      {ms >= 1900 && <div className="stage-gold fire"><GoldCounter value={PAYOUT[level.slug] ?? 1} target={1} label="" /></div>}
      {ms >= 3900 && seal && <div className="cut-seal"><img src={seal} alt="" /><span className="drip" /></div>}
      <div className="cut-flash" />
      <div className="bark cine"><Barkeep mood={stamped ? 'amused' : 'neutral'} size={84} />{ms >= 5000 && <p>“{line}”</p>}</div>
    </div>
  );
}

/** The cask head: a lock dial that spins, then the head bursts outward. */
function Cask({ phase }: { phase: Phase }) {
  const burst = phase !== 'lock';
  return (
    <svg className="cask-head" viewBox="0 0 300 300">
      <defs>
        <radialGradient id="ch-wood" cx="45%" cy="40%" r="65%"><stop offset="0" stopColor="#8a5a34" /><stop offset="1" stopColor="#3a2416" /></radialGradient>
        <radialGradient id="ch-glow"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.9" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
      </defs>
      {burst && <circle cx="150" cy="150" r="150" fill="url(#ch-glow)" className="glow" />}
      <circle cx="150" cy="150" r="128" fill="none" stroke="#1a1410" strokeWidth="14" />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <path key={i} className={`stave ${burst ? 'fly' : ''}`} style={{ ['--a' as string]: `${i * 60 + 30}deg` }}
          d={`M150 150 L${150 + 120 * Math.cos((i * 60) * Math.PI / 180)} ${150 + 120 * Math.sin((i * 60) * Math.PI / 180)} A120 120 0 0 1 ${150 + 120 * Math.cos(((i + 1) * 60) * Math.PI / 180)} ${150 + 120 * Math.sin(((i + 1) * 60) * Math.PI / 180)}Z`}
          fill="url(#ch-wood)" stroke="#2a1a10" strokeWidth="2" />
      ))}
      {!burst && (
        <g className="dial">
          <circle cx="150" cy="150" r="34" fill="#c9a45a" stroke="#6b4e1e" strokeWidth="4" />
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1="150" y1="121" x2="150" y2="128" stroke="#4f3d12" strokeWidth="3" transform={`rotate(${i * 30} 150 150)`} />)}
          <rect x="146" y="138" width="8" height="18" rx="3" fill="#2a1f16" />
        </g>
      )}
    </svg>
  );
}

/** Coins arcing out of the cask: a short-lived 2D particle burst with gravity. */
function CoinBurst() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext('2d')!;
    const dpr = Math.min(1.5, devicePixelRatio);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const cx = innerWidth / 2, cy = innerHeight * 0.46;
    const coins = Array.from({ length: 110 }, (_, i) => ({
      x: cx, y: cy, vx: (Math.random() - 0.5) * 16, vy: -9 - Math.random() * 13, r: 7 + Math.random() * 6,
      spin: Math.random() * 6, vs: 0.15 + Math.random() * 0.3, delay: i * 9,
    }));
    const t0 = performance.now();
    let raf = 0, clinks = 0, prev = t0;
    const draw = (now: number) => {
      const t = now - t0;
      // Time-based: the burst looks the same at 30, 60 or 144 Hz.
      const f = Math.min(4, (now - prev) / 16.67);
      prev = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const k of coins) {
        if (t < k.delay) continue;
        k.vy += 0.42 * f; k.x += k.vx * f; k.y += k.vy * f; k.spin += k.vs * f;
        if (k.y > innerHeight - 30) { k.y = innerHeight - 30; k.vy *= -0.35; k.vx *= 0.7; }
        const w = Math.abs(Math.cos(k.spin)) * k.r;
        ctx.beginPath(); ctx.ellipse(k.x, k.y, Math.max(1.5, w), k.r, 0, 0, Math.PI * 2);
        const g = ctx.createLinearGradient(k.x - k.r, k.y - k.r, k.x + k.r, k.y + k.r);
        g.addColorStop(0, '#fff0b8'); g.addColorStop(0.45, '#e8b04a'); g.addColorStop(1, '#8a6420');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = 'rgba(90, 62, 20, 0.8)'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (Math.floor(t / 90) > clinks && t < 1800) { clinks = Math.floor(t / 90); coinLadder(clinks); }
      if (t < 4200) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="coins" />;
}

/** Bars of a histogram, with the viewer's own bucket marked. */
function Histogram({ values, mine, label, unit }: { values: number[]; mine?: number; label: string; unit: string }) {
  if (values.length === 0) {
    return (
      <div className="hist">
        <figcaption><b>{label}</b></figcaption>
        <p className="hist-mine">{mine !== undefined ? `${mine.toLocaleString('en-US')} ${unit}` : 'not recorded'}</p>
        <p className="hist-note">{mine !== undefined ? 'Nobody else has a recorded solve yet. The bar is yours to set.' : 'This solve didn\'t go through the client, so there\'s nothing to measure.'}</p>
      </div>
    );
  }
  const all = mine !== undefined ? [...values, mine] : values;
  const lo = Math.min(...all), hi = Math.max(...all);
  const buckets = 10, step = (hi - lo) / buckets || 1;
  const counts = Array(buckets).fill(0);
  for (const v of values) counts[Math.min(buckets - 1, Math.floor((v - lo) / step))]++;
  const mineAt = mine !== undefined ? Math.min(buckets - 1, Math.floor((mine - lo) / step)) : -1;
  const top = Math.max(...counts, 1);
  const better = mine !== undefined ? values.filter(v => v > mine).length : 0;
  return (
    <figure className="hist">
      <figcaption><b>{label}</b>{mine !== undefined && <span>yours: {mine.toLocaleString('en-US')} {unit}</span>}</figcaption>
      <div className="bars" role="img" aria-label={`${label}: ${values.length} solves from ${lo} to ${hi} ${unit}${mine !== undefined ? `, yours ${mine}` : ''}`}>
        {counts.map((n, i) => <span key={i} className={i === mineAt ? 'mine' : ''} style={{ height: `${(n / top) * 100}%` }} />)}
      </div>
      <p className="hist-axis"><span>{lo.toLocaleString('en-US')}</span><span>{hi.toLocaleString('en-US')} {unit}</span></p>
      {mine !== undefined && values.length > 0 && <p className="hist-note">Leaner than {Math.round((better / values.length) * 100)}% of recorded solves.</p>}
    </figure>
  );
}

function Card({ level, viewer, seal, mine, line, title, onReplay }: { level: Level; viewer: string | null; seal: string | null; mine: { gas?: number; bytes?: number; claimHash?: string }; line: string; title: string | null; onReplay(): void }) {
  const stats = useQuery({
    queryKey: ['heist-stats', level.slug],
    queryFn: async () => ({ runs: await runs(level.slug), deploys: await deploys(level.slug) }),
  });
  const gasMine = mine.gas ?? stats.data?.runs.filter(r => r.caller === viewer).at(-1)?.gas;
  const bytesMine = mine.bytes ?? stats.data?.deploys.filter(d => d.creator === viewer).at(-1)?.bytes;
  const others = <T extends { caller?: string; creator?: string }>(xs: T[]) => xs.filter(x => (x.caller ?? x.creator) !== viewer);
  const card = useRef<HTMLDivElement>(null);

  async function sharePng() {
    play('ui-confirm');
    const W = 1200, H = 630, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    await document.fonts.ready;
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.3, H * 0.45, 20, W * 0.3, H * 0.45, 520);
    g.addColorStop(0, 'rgba(232,176,74,0.22)'); g.addColorStop(1, 'rgba(232,176,74,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (seal) { const img = new Image(); img.src = seal; await img.decode(); ctx.drawImage(img, 70, 170, 280, 280); }
    ctx.fillStyle = '#efe3c8'; ctx.font = '64px "IM Fell English"'; ctx.fillText(level.title, 400, 230);
    ctx.fillStyle = '#e8b04a'; ctx.font = 'italic 32px "IM Fell English"'; ctx.fillText('robbed on gno.land', 400, 280);
    ctx.fillStyle = '#b3a58c'; ctx.font = '26px "Victor Mono"';
    if (gasMine) ctx.fillText(`exploit gas   ${gasMine.toLocaleString('en-US')}`, 400, 360);
    if (bytesMine) ctx.fillText(`realm size    ${bytesMine.toLocaleString('en-US')} bytes`, 400, 400);
    if (viewer) ctx.fillText(`thief         ${short(viewer)}`, 400, 440);
    ctx.fillStyle = '#efe3c8'; ctx.font = '36px "IM Fell English"'; ctx.fillText('Tavern Heist', 70, 570);
    ctx.fillStyle = '#b3a58c'; ctx.font = '22px "Figtree"'; ctx.fillText('a security wargame for gno.land', 290, 570);
    const a = document.createElement('a');
    a.download = `tavern-heist-${level.slug}.png`; a.href = c.toDataURL('image/png'); a.click();
  }

  return (
    <div className="heist-card" ref={card}>
      <div className="seal-col">
        {seal ? <img src={seal} alt={`Wax seal of ${level.title}`} width={200} height={200} /> : <div className="seal-wait">Fetching your seal from the hub…</div>}
      </div>
      <div className="info-col">
        <p className="no">Cask {['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][level.order]} robbed</p>
        {title && <p className="thief-title">the {title}</p>}
        <h2>{level.title}</h2>
        <div className="bark small"><Barkeep mood="amused" size={56} /><p>“{line}”</p></div>
        <div className="hists">
          {stats.isLoading && <p className="dim">Reading every recorded heist from the indexer…</p>}
          {stats.isError && <p className="dim">The indexer isn't answering, so there's nothing to compare against right now.</p>}
          {stats.data && (
            <>
              <Histogram label="Exploit gas" unit="gas" values={others(stats.data.runs).map(r => r.gas)} mine={gasMine} />
              <Histogram label="Realm size" unit="bytes" values={others(stats.data.deploys).map(d => d.bytes)} mine={bytesMine} />
            </>
          )}
        </div>
        <p className="dim">Compared against heists played through this client (tagged on chain by memo).</p>
        <div className="actions">
          <button className="btn btn-brass" onClick={sharePng}>Save the card as PNG</button>
          <button className="btn btn-oak" onClick={onReplay}>Replay the heist</button>
          <Link className="btn btn-oak" to="/cellar">Back to the cellar</Link>
          {viewer && <Link className="btn btn-ghost" to={`/profile/${viewer}`}>Trophy shelf</Link>}
        </div>
      </div>
    </div>
  );
}
