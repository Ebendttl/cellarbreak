// The director's cut of the heist (FEATURES.directorsCut), about 6.6 s:
//   test     a beat of silence; the camera eases in as the lock is tried
//   tumbler  slow motion: three pins rise one by one and the dial aligns
//   burst    the cask head breaks into its boards, each a small rigid body
//   pour     coins arc out and drop into the ledger, whose pages flip as the
//            gold counter slams up in flames
//   seal     the wax seal drops, drips and stamps: a shake and an amber flash
//   bark     the Barkeep, amused, has his say
// One canvas, one clock. The physics steps at a fixed rate from a seeded
// random source, so any moment renders the same way twice (?hold=<ms> in dev).
import { useEffect, useRef } from 'react';
import { coinLadder, play } from '../audio/sfx';

export const CUT: [CutPhase, number][] = [['test', 0], ['tumbler', 700], ['burst', 1500], ['pour', 1900], ['seal', 3900], ['bark', 5000], ['card', 6600]];
export type CutPhase = 'test' | 'tumbler' | 'burst' | 'pour' | 'seal' | 'bark' | 'card';
export const STAMP_AT = 4250; // the seal hits the page
export const phaseAt = (ms: number): CutPhase => CUT.reduce<CutPhase>((p, [name, at]) => (ms >= at ? name : p), 'test');

const G = 2600; // px/s² for boards and coins
const HEAD_R = 150;

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

type Board = { pts: [number, number][]; x: number; y: number; a: number; vx: number; vy: number; w: number; shade: number };
type Coin = { born: number; x0: number; y0: number; vx: number; vy: number; flight: number; r: number; spin: number };

/** The cask head cut into five vertical boards, each a polygon around its own centre. */
function splitHead(cx: number, cy: number): Board[] {
  const cuts = [-HEAD_R, -90, -32, 30, 92, HEAD_R];
  const boards: Board[] = [];
  for (let i = 0; i < 5; i++) {
    const [x0, x1] = [cuts[i], cuts[i + 1]];
    const pts: [number, number][] = [];
    // top edge along the circle, left to right, then the bottom edge back
    for (let s = 0; s <= 8; s++) { const x = x0 + ((x1 - x0) * s) / 8; pts.push([x, -Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x))]); }
    for (let s = 8; s >= 0; s--) { const x = x0 + ((x1 - x0) * s) / 8; pts.push([x, Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x))]); }
    const mx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
    boards.push({ pts: pts.map(([x, y]) => [x - mx, y]), x: cx + mx, y: cy, a: 0, vx: 0, vy: 0, w: 0, shade: i % 2 });
  }
  return boards;
}

export function CutStage({ t0, hold, reduced }: { t0: number; hold: number | null; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, ctx = c.getContext('2d')!;
    const dpr = Math.min(1.5, devicePixelRatio);
    const W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
    const cx = W / 2, cy = H * 0.44, floor = H - 36;
    const book = { x: W / 2, y: H * 0.8 };
    const rand = rng(7);
    const boards = splitHead(cx, cy);
    const coins: Coin[] = Array.from({ length: 90 }, (_, i) => {
      // coins spray from across the broken head and arc wide, left and right, into the book
      const side = i % 2 ? 1 : -1;
      const flight = 0.55 + rand() * 0.25; // short flights keep the arcs under the counter
      const tx = book.x + (rand() - 0.5) * 110, ty = book.y - 6 + (rand() - 0.5) * 14;
      const x0 = cx + side * (40 + rand() * 110), y0 = cy - 20 + (rand() - 0.5) * 80;
      // aim each coin so that, under gravity, it lands in the book after `flight` seconds
      return { born: 1900 + i * 16 + rand() * 40, x0, y0, flight, vx: (tx - x0) / flight, vy: (ty - y0 - 0.5 * G * flight * flight) / flight, r: 7 + rand() * 5, spin: rand() * 6 };
    });
    let simT = 1500, burst = false, raf = 0, clinks = 0, played = new Set<string>();

    const step = (dt: number) => {
      if (!burst) {
        burst = true;
        for (const b of boards) {
          const dx = b.x - cx;
          b.vx = dx * 5.5 + (rand() - 0.5) * 220;
          b.vy = -520 - rand() * 380;
          b.w = (dx >= 0 ? 1 : -1) * (2.5 + rand() * 5);
        }
      }
      for (const b of boards) {
        b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
        // the lowest corner meets the floor: bounce, lose energy, slow the spin
        const ca = Math.cos(b.a), sa = Math.sin(b.a);
        let low = -Infinity;
        for (const [px, py] of b.pts) low = Math.max(low, b.y + px * sa + py * ca);
        if (low > floor) { b.y -= low - floor; if (b.vy > 0) b.vy *= -0.32; b.vx *= 0.72; b.w *= 0.6; }
      }
    };

    const grain = [0, 1].map(shade => { const g = ctx.createLinearGradient(-30, -HEAD_R, 30, HEAD_R); g.addColorStop(0, shade ? '#8a5a34' : '#7a4e2c'); g.addColorStop(1, '#3a2416'); return g; });
    const wood = (shade: number) => grain[shade];
    // one coin, drawn once; each frame stamps it, squeezed sideways for the spin
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 48;
    { const sx = sprite.getContext('2d')!, g = sx.createLinearGradient(0, 0, 48, 48);
      g.addColorStop(0, '#fff0b8'); g.addColorStop(0.45, '#e8b04a'); g.addColorStop(1, '#8a6420');
      sx.beginPath(); sx.arc(24, 24, 22, 0, Math.PI * 2); sx.fillStyle = g; sx.fill(); sx.strokeStyle = 'rgba(90,62,20,.8)'; sx.lineWidth = 2; sx.stroke(); }
    const drawBoard = (b: Board) => {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      ctx.beginPath(); b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = wood(b.shade); ctx.fill(); ctx.strokeStyle = '#1e140c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(30,20,12,.35)'; ctx.lineWidth = 1.5;
      for (const gx of [-8, 6]) { ctx.beginPath(); ctx.moveTo(gx, -HEAD_R * 0.8); ctx.bezierCurveTo(gx + 6, -20, gx - 6, 20, gx + 2, HEAD_R * 0.8); ctx.stroke(); }
      ctx.restore();
    };
    const drawHead = (t: number) => {
      // the whole head before it breaks, iron hoop and all
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, HEAD_R, 0, Math.PI * 2); ctx.clip();
      for (const b of boards) drawBoard({ ...b, a: 0 });
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, HEAD_R + 8, 0, Math.PI * 2); ctx.strokeStyle = '#2a211a'; ctx.lineWidth = 16; ctx.stroke();
      ctx.strokeStyle = '#c9a45a'; ctx.lineWidth = 3; ctx.stroke();
      if (t >= 700) { // the lock glows as it gives
        const k = Math.min(1, (t - 700) / 800);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, HEAD_R * 1.4);
        g.addColorStop(0, `rgba(255,207,122,${0.35 * k})`); g.addColorStop(1, 'rgba(255,207,122,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - HEAD_R * 1.5, cy - HEAD_R * 1.5, HEAD_R * 3, HEAD_R * 3);
      }
    };
    const drawCoins = (t: number) => {
      for (const k of coins) {
        const s = (t - k.born) / 1000;
        if (s < 0 || s > k.flight) continue;
        const x = k.x0 + k.vx * s, y = k.y0 + k.vy * s + 0.5 * G * s * s;
        const w = Math.max(1.5, Math.abs(Math.cos(k.spin + s * 14)) * k.r);
        ctx.drawImage(sprite, x - w, y - k.r, w * 2, k.r * 2);
      }
    };

    const frame = (now: number) => {
      const t = hold ?? (reduced ? now - t0 : now - t0);
      // fixed-rate physics up to the current moment
      if (t >= 1500) while (simT + 1000 / 120 <= t) { step(1 / 120); simT += 1000 / 120; }
      ctx.clearRect(0, 0, W, H);
      // the camera eases in while the lock is tried, then snaps back as it gives
      const z = t < 700 ? 1 + 0.03 * (t / 700) : t < 1500 ? 1.03 + 0.05 * ((t - 700) / 800) : Math.max(1, 1.08 - 0.08 * ((t - 1500) / 300));
      // the stamp's shake, in the canvas so the page itself never moves
      const k = (t - STAMP_AT) / 320, amp = k > 0 && k < 1 ? 7 * (1 - k) : 0;
      ctx.save(); ctx.translate(cx + amp * Math.sin(t * 0.09), cy + amp * Math.cos(t * 0.11)); ctx.scale(z, z); ctx.translate(-cx, -cy);
      if (t < 1500) drawHead(t);
      else {
        if (t < 1700) { // the flash of the break
          ctx.fillStyle = `rgba(255,214,140,${0.5 * (1 - (t - 1500) / 200)})`; ctx.fillRect(0, 0, W, H);
        }
        for (const b of boards) drawBoard(b);
        drawCoins(t);
      }
      ctx.restore();
      if (!hold) {
        const due = (key: string, at: number, fn: () => void) => { if (t >= at && !played.has(key)) { played.add(key); fn(); } };
        due('p1', 900, () => play('lock-click', { volume: 0.5 })); due('p2', 1100, () => play('lock-click', { volume: 0.55 })); due('p3', 1300, () => play('lock-click', { volume: 0.6 }));
        if (t > 2650 && t < 3600 && Math.floor((t - 2650) / 70) > clinks) { clinks = Math.floor((t - 2650) / 70); coinLadder(clinks); }
        if (t < 5200) raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [t0, hold, reduced]);
  return <canvas ref={ref} className="cut-canvas" />;
}

/** The lock being tried: a dial that wiggles, then three pins rise in slow motion. */
export function CutLock({ phase }: { phase: CutPhase }) {
  if (phase !== 'test' && phase !== 'tumbler') return null;
  return (
    <svg className={`cut-lock ${phase}`} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="44" fill="#c9a45a" stroke="#6b4e1e" strokeWidth="5" />
      <g className="dial">{Array.from({ length: 12 }, (_, i) => <line key={i} x1="60" y1="20" x2="60" y2="28" stroke="#4f3d12" strokeWidth="3" transform={`rotate(${i * 30} 60 60)`} />)}</g>
      <rect x="55" y="46" width="10" height="26" rx="3" fill="#1a120c" />
      {[0, 1, 2].map(i => <rect key={i} className={`pin p${i}`} x={40 + i * 16} y="78" width="8" height="18" rx="2" fill="#efe3c8" stroke="#6b4e1e" />)}
    </svg>
  );
}

/** The ledger the coins pour into: pages flip while the gold lands. */
export function CutLedger({ phase }: { phase: CutPhase }) {
  if (phase === 'test' || phase === 'tumbler') return null;
  return (
    <div className={`cut-ledger ${phase === 'pour' ? 'flipping' : ''}`} aria-hidden="true">
      <span className="cover l" /><span className="cover r" />
      {[0, 1, 2, 3].map(i => <span key={i} className="leaf" style={{ animationDelay: `${i * 0.18}s` }} />)}
    </div>
  );
}
