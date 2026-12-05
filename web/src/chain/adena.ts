// Adena wallet bridge (window.adena). Shapes follow docs.adena.app and the
// extension's own source (inject/message/methods). Everything is defensive:
// fields the docs don't pin down are read optionally.
import { CHAIN_ID, CHAIN_NAME, RPC_URL } from '../config';
import { useStore } from '../state/store';

// Adena's content script can inject window.adena after the app's first render,
// especially on a cold cache. Keep looking for a few seconds and tell the store.
if (typeof window !== 'undefined' && !window.adena) {
  const started = Date.now();
  const t = window.setInterval(() => {
    if (window.adena) { useStore.setState({ adena: true }); window.clearInterval(t); }
    else if (Date.now() - started > 5000) window.clearInterval(t);
  }, 150);
}

type AdenaResponse<T = any> = { code: number; status: 'success' | 'failure'; type: string; message: string; data: T };
type Adena = {
  version?: string;
  AddEstablish(name: string): Promise<AdenaResponse>;
  GetAccount(): Promise<AdenaResponse<{ address: string; chainId: string; coins?: string }>>;
  AddNetwork(n: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaResponse>;
  SwitchNetwork(chainId: string): Promise<AdenaResponse>;
  DoContract(req: { messages: { type: string; value: object }[]; memo?: string }): Promise<AdenaResponse>;
  On(event: 'changedAccount' | 'changedNetwork', cb: (v: string) => void): void;
};

declare global {
  interface Window { adena?: Adena }
}

export class WalletError extends Error {}

export const hasAdena = () => typeof window !== 'undefined' && !!window.adena;
const adena = () => {
  if (!window.adena) throw new WalletError('Adena is not installed');
  return window.adena;
};

export type Account = { address: string; chainId: string };

/** Asks Adena to trust this site, then puts it on Onyx. */
export async function connect(): Promise<Account> {
  const a = adena();
  const est = await a.AddEstablish('Cellarbreak');
  if (est.status !== 'success' && est.type !== 'ALREADY_CONNECTED') throw new WalletError(est.message || 'connection refused');
  await ensureOnyx();
  return account();
}

export async function account(): Promise<Account> {
  const res = await adena().GetAccount();
  if (res.status !== 'success' || !res.data?.address) throw new WalletError(res.message || 'no account');
  return { address: res.data.address, chainId: res.data.chainId };
}

export async function ensureOnyx(): Promise<void> {
  const a = adena();
  const sw = await a.SwitchNetwork(CHAIN_ID);
  if (sw.status === 'success' || sw.type === 'REDUNDANT_CHANGE_REQUEST') return;
  await a.AddNetwork({ chainId: CHAIN_ID, chainName: CHAIN_NAME, rpcUrl: RPC_URL });
  const again = await a.SwitchNetwork(CHAIN_ID);
  if (again.status !== 'success' && again.type !== 'REDUNDANT_CHANGE_REQUEST') throw new WalletError(again.message || 'could not switch to Onyx');
}

/** The account, if Adena already trusts this site; never prompts. Waits briefly for injection. */
export async function silentAccount(): Promise<Account | null> {
  for (let i = 0; i < 20 && !window.adena; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.adena) return null;
  try {
    const res = await window.adena.GetAccount();
    return res.status === 'success' && res.data?.address ? { address: res.data.address, chainId: res.data.chainId } : null;
  } catch { return null; }
}

export function onAccountChange(cb: (addr: string) => void) { if (hasAdena()) adena().On('changedAccount', cb); }
export function onNetworkChange(cb: (net: string) => void) { if (hasAdena()) adena().On('changedNetwork', cb); }

export type TxResult = {
  ok: boolean;
  hash?: string;
  height?: number;
  gasUsed?: number;
  /** the realm's return value or panic text, verbatim when the wallet passes it on */
  detail?: string;
  message: string;
};

const b64ToHex = (b: string) => {
  try { return Array.from(atob(b), c => c.charCodeAt(0).toString(16).padStart(2, '0')).join(''); } catch { return b; }
};

function normalize(res: AdenaResponse): TxResult {
  const d = res.data ?? {};
  const deliver = d.deliverTx ?? d.deliver_tx ?? {};
  const base = deliver.ResponseBase ?? deliver;
  const gas = Number(deliver.GasUsed ?? deliver.gas_used ?? d.gasUsed);
  const log: string | undefined = base?.Log ?? base?.log ?? d.error ?? undefined;
  let detail: string | undefined;
  if (base?.Data) { try { detail = new TextDecoder().decode(Uint8Array.from(atob(base.Data), c => c.charCodeAt(0))).trim(); } catch { /* not base64 */ } }
  return {
    ok: res.status === 'success',
    hash: d.hash ? (/^[0-9a-f]+$/i.test(d.hash) ? d.hash : b64ToHex(d.hash)) : undefined,
    height: d.height ? Number(d.height) : undefined,
    gasUsed: Number.isFinite(gas) ? gas : undefined,
    detail: detail || (res.status !== 'success' ? log : undefined),
    message: res.message,
  };
}

/** MsgCall: a crossing function on a realm. */
export async function call(caller: string, pkg: string, func: string, args: string[] = [], send = '', memo = 'tavern-heist'): Promise<TxResult> {
  const res = await adena().DoContract({
    messages: [{ type: '/vm.m_call', value: { caller, send, pkg_path: pkg, func, args } }],
    memo,
  });
  return normalize(res);
}

/** MsgAddPackage: deploys the player's attacker realm under their own namespace. */
export async function addPackage(creator: string, path: string, files: { name: string; body: string }[], memo = 'tavern-heist'): Promise<TxResult> {
  const name = path.split('/').pop()!;
  // The chain refuses a MemPackage whose files aren't sorted by name (byte-wise),
  // and reports it as InvalidPkgPathError (tm2 std.MemPackage.ValidateBasic).
  const sorted = [...files].sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  const res = await adena().DoContract({
    messages: [{ type: '/vm.m_addpkg', value: { creator, deposit: '', package: { name, path, files: sorted } } }],
    memo,
  });
  return normalize(res);
}
