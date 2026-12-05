// Onyx tx-indexer (GraphQL). Event filters and top-level fields (memo, success)
// are honoured; nested message-field filters are ignored by this indexer, so
// the client tags its own transactions with a memo: tavern-heist:<kind>:<slug>.
// Stats built from memos cover heists played through this client; solves made
// another way still appear through the hub's HeistSolved events.
import { INDEXER_URL, HUB } from '../config';

export const memo = (kind: 'instance' | 'deploy' | 'run' | 'claim', slug: string) => `tavern-heist:${kind}:${slug}`;

async function gql<T>(query: string): Promise<T> {
  const res = await fetch(INDEXER_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }) });
  if (!res.ok) throw new Error(`indexer answered ${res.status}`);
  const body = await res.json();
  if (body.errors?.length) throw new Error(body.errors[0].message);
  return body.data;
}

export const b64ToHex = (b: string) => Array.from(atob(b), c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

export type Solve = { player: string; level: string; height: number; hash: string };

/** Every HeistSolved (or, with type, HeistRepeated) the hub emitted, newest first. */
export async function solves(limit = 200, type: 'HeistSolved' | 'HeistRepeated' = 'HeistSolved'): Promise<Solve[]> {
  const data = await gql<{ getTransactions: any[] | null }>(`{ getTransactions(where: {success: {eq: true}, response: {events: {GnoEvent: {type: {eq: "${type}"}, pkg_path: {eq: "${HUB}"}}}}}, order: {heightAndIndex: DESC}, limit: ${limit}) {
    hash block_height response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`);
  const out: Solve[] = [];
  for (const tx of data.getTransactions ?? []) {
    for (const ev of tx.response?.events ?? []) {
      if (ev?.type !== type || ev.pkg_path !== HUB) continue;
      const a = Object.fromEntries((ev.attrs ?? []).map((x: any) => [x.key, x.value]));
      out.push({ player: a.player, level: a.level, height: Number(a.height ?? tx.block_height), hash: b64ToHex(tx.hash) });
    }
  }
  return out;
}

export type RunStat = { caller: string; gas: number; height: number; hash: string };
/** Successful exploit runs sent through this client for one level. */
export async function runs(slug: string, limit = 500): Promise<RunStat[]> {
  const data = await gql<{ getTransactions: any[] | null }>(`{ getTransactions(where: {success: {eq: true}, memo: {eq: "${memo('run', slug)}"}}, limit: ${limit}) {
    hash block_height gas_used messages { value { ... on MsgCall { caller } } } } }`);
  return (data.getTransactions ?? []).map(t => ({ caller: t.messages?.[0]?.value?.caller ?? '', gas: t.gas_used, height: t.block_height, hash: b64ToHex(t.hash) }));
}

export type DeployStat = { creator: string; path: string; bytes: number; height: number; files: { name: string; body: string }[] };
/** Successful attacker-realm deploys sent through this client for one level. */
export async function deploys(slug: string, limit = 500): Promise<DeployStat[]> {
  const data = await gql<{ getTransactions: any[] | null }>(`{ getTransactions(where: {success: {eq: true}, memo: {eq: "${memo('deploy', slug)}"}}, limit: ${limit}) {
    block_height messages { value { ... on MsgAddPackage { creator package { path files { name body } } } } } } }`);
  return (data.getTransactions ?? []).flatMap(t => (t.messages ?? []).map((m: any) => {
    const files = (m.value?.package?.files ?? []).filter((f: any) => f.name.endsWith('.gno'));
    return { creator: m.value?.creator ?? '', path: m.value?.package?.path ?? '', height: t.block_height, files, bytes: files.reduce((n: number, f: any) => n + f.body.length, 0) };
  }));
}
