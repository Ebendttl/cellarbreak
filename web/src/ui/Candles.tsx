// Hint candles: blow one out to read its hint. Blown candles stay out (localStorage).
import { useStore } from '../state/store';
import { blowOut } from '../audio/sfx';

export function Candles({ slug, hints }: { slug: string; hints: readonly string[] }) {
  const blown = useStore(s => s.blown[slug] ?? 0);
  const blow = useStore(s => s.blow);
  return (
    <div className="hints">
      <div className="candles" role="group" aria-label="Hints: blow out a candle to read one">
        {hints.map((h, i) => (
          <button key={i} className="candle" aria-pressed={i < blown} disabled={i > blown}
            title={i > blown ? 'Blow out the earlier candles first' : undefined}
            onClick={() => { if (i === blown) { blowOut(); blow(slug, i + 1); } }}>
            <span className="smoke" aria-hidden="true" /><span className="flame" aria-hidden="true" />
            <span className="wick" aria-hidden="true" /><span className="stick" aria-hidden="true" />
            Hint {i + 1}
          </button>
        ))}
      </div>
      <ol className="hint-text" aria-live="polite">
        {hints.slice(0, blown).map((h, i) => <li key={i}>{h}</li>)}
        {blown === 0 && <li className="none">Three candles. Each one you blow out stays out.</li>}
      </ol>
    </div>
  );
}
