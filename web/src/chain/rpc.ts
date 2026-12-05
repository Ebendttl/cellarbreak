// Read-only chain access over the RPC's ABCI query endpoint. Onyx serves CORS *,
// so the browser talks to the chain directly with no backend.
import { HUB, RPC_URL } from '../config';

export class ChainError extends Error {}
export class ChainUnreachable extends Error {}

const toHex = (s: string) => Array.from(new TextEncoder().encode(s), b => b.toString(16).padStart(2, '0')).join('');
const fromB64 = (b: string) => new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0)));

async function abci(path: string, data: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${RPC_URL}/abci_query?path=%22${encodeURIComponent(path)}%22&data=0x${toHex(data)}`);
  } catch {
    throw new ChainUnreachable('Onyx is not answering');
  }
  if (!res.ok) throw new ChainUnreachable(`Onyx answered ${res.status}`);
  const body = await res.json();
  const base = body?.result?.response?.ResponseBase;
  if (!base) throw new ChainUnreachable('unexpected RPC answer');
  if (base.Error) throw new ChainError(String(base.Error.value ?? base.Log ?? 'query failed'));
  return base.Data ? fromB64(base.Data) : '';
}

/** Evaluates expr inside pkg and returns the VM's typed text, e.g. `(25 int64)`. */
export const qevalRaw = (pkg: string, expr: string) => abci('vm/qeval', `${pkg}.${expr}`);

/** Parses one qeval result: numbers, bools, strings, addresses and []string. */
export function parseQeval(raw: string): unknown {
  const s = raw.trim();
  const slice = s.match(/^\(slice\[(.*)\] \[\]string\)$/s);
  if (slice) return [...slice[1].matchAll(/\("((?:[^"\\]|\\.)*)" string\)/g)].map(m => JSON.parse(`"${m[1]}"`));
  const str = s.match(/^\("((?:[^"\\]|\\.)*)" [\w.]+\)$/s);
  if (str) return JSON.parse(`"${str[1]}"`);
  const prim = s.match(/^\(([^\s]+) (u?int\d*|bool|float\d+)\)$/);
  if (prim) {
    if (prim[2] === 'bool') return prim[1] === 'true';
    return Number(prim[1]);
  }
  return s;
}

export async function qeval<T = unknown>(pkg: string, expr: string): Promise<T> {
  return parseQeval(await qevalRaw(pkg, expr)) as T;
}

export const qrender = (pkg: string, path = '') => abci('vm/qrender', `${pkg}:${path}`);
export const qfile = (path: string) => abci('vm/qfile', path);

export type PkgStatus = 'live' | 'inert' | 'absent';
export async function pkgStatus(path: string): Promise<PkgStatus> {
  const meta = JSON.parse(await abci('vm/qpkgmeta_json', path));
  return meta.status;
}

export async function ugnotBalance(addr: string): Promise<number> {
  const raw = JSON.parse(await abci(`bank/balances/${addr}`, ''));
  const m = String(raw).match(/(\d+)ugnot/);
  return m ? Number(m[1]) : 0;
}

/** When a block was made (ms since epoch). */
export async function blockTime(height: number): Promise<number> {
  const res = await fetch(`${RPC_URL}/block?height=${height}`);
  return Date.parse((await res.json()).result.block.header.time);
}

export async function chainHeight(): Promise<number> {
  try {
    const res = await fetch(`${RPC_URL}/status`);
    return Number((await res.json()).result.sync_info.latest_block_height);
  } catch {
    throw new ChainUnreachable('Onyx is not answering');
  }
}

/** First free attacker path for this player and level: heist02, heist02b, heist02c… */
/** The player's newest attacker realm for a cask, read from the chain: the last
 *  heistNN, heistNNb, … path that exists. null if they never deployed one. */
export async function latestRealm(player: string, order: number): Promise<{ path: string; status: 'live' | 'inert' } | null> {
  const base = `heist${String(order).padStart(2, '0')}`;
  let found: { path: string; status: 'live' | 'inert' } | null = null;
  for (const suffix of ['', ...'bcdefghijklmnopqrstuvwxyz']) {
    const path = `gno.land/r/${player}/${base}${suffix}`;
    const st = await pkgStatus(path);
    if (st === 'absent') break;
    found = { path, status: st };
  }
  return found;
}

export async function nextFreePath(player: string, order: number): Promise<string> {
  const base = `heist${String(order).padStart(2, '0')}`;
  for (const suffix of ['', ...'bcdefghijklmnopqrstuvwxyz']) {
    const path = `gno.land/r/${player}/${base}${suffix}`;
    if ((await pkgStatus(path)) === 'absent') return path;
  }
  throw new ChainError('all 26 attacker paths for this cask are taken');
}

/** The wax seal the hub renders for a player and level, as a data URI (null if none). */
export async function fetchSeal(addr: string, slug: string) {
  const md = await qrender(HUB, `seal/${addr}/${slug}`);
  return md.match(/\((data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+)\)/)?.[1] ?? null;
}
