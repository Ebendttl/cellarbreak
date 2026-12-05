// ?debug: the page's real frame rate (requestAnimationFrame), on every screen,
// including the Heist cinematic. The cellar adds its own 3D render stats.
import { useEffect, useState } from 'react';

export function DebugFps() {
  const [fps, setFps] = useState({ now: 0, min: Infinity });
  useEffect(() => {
    let raf = 0, n = 0, t0 = performance.now(), min = Infinity;
    const tick = (now: number) => {
      n++;
      if (now - t0 >= 500) {
        const f = Math.round((n * 1000) / (now - t0));
        min = Math.min(min, f);
        setFps({ now: f, min });
        n = 0; t0 = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="debug-fps" aria-hidden="true">page {fps.now} fps (lowest {fps.min === Infinity ? '…' : fps.min})</div>;
}
