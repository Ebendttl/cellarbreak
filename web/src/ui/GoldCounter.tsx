// The gold counter: Fell numerals that count up, punch and settle (Balatro-style),
// with a rising coin clink. Flames lick up once the value crosses the target.
import { useEffect, useRef, useState } from 'react';
import { coinLadder } from '../audio/sfx';
import { reducedMotion } from '../state/store';

export function GoldCounter({ value, target, format = (n: number) => n.toLocaleString('en-US'), label }:
  { value: number | null; target?: number; format?: (n: number) => string; label: string }) {
  const [shown, setShown] = useState(value ?? 0);
  const [punch, setPunch] = useState(0);
  const prev = useRef(value ?? 0);
  useEffect(() => {
    if (value === null) return;
    const from = prev.current, to = value;
    prev.current = value;
    if (from === to) { setShown(to); return; }
    if (reducedMotion()) { setShown(to); return; }
    const t0 = performance.now(), dur = Math.min(1100, 400 + Math.log10(Math.abs(to - from) + 1) * 140);
    let raf = 0, ticks = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const v = Math.round(from + (to - from) * (1 - (1 - p) ** 4));
      setShown(v);
      if (to > from && Math.floor(p * 12) > ticks) { ticks = Math.floor(p * 12); coinLadder(ticks); }
      if (p < 1) raf = requestAnimationFrame(tick); else setPunch(x => x + 1);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const fire = target !== undefined && value !== null && value >= target;
  return (
    <div className={`gold ${fire ? 'fire' : ''}`}>
      <span className="num"><output key={punch} className={punch ? 'punch' : ''} aria-live="polite">{value === null ? '–' : format(shown)}</output></span>
      <span className="gold-label">{label}</span>
    </div>
  );
}
