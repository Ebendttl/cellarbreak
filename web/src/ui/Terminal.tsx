import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';

export function Terminal() {
  const log = useStore(s => s.log);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [log.length]);
  return (
    <div className="terminal" role="log" aria-label="Transaction log" aria-live="polite">
      {log.length === 0 && <p className="dim">$ waiting for your first move</p>}
      {log.map(l => (
        <p key={l.id} className={l.kind}>{l.kind === 'ok' ? '✓ ' : l.kind === 'error' ? '✗ ' : l.kind === 'pending' ? '… ' : '$ '}{l.text}</p>
      ))}
      <div ref={end} />
    </div>
  );
}
