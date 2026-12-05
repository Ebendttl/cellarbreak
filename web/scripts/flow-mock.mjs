#!/usr/bin/env node
// UI flow check with a stand-in window.adena (Adena's documented response shapes).
// Chain reads are real (Onyx); signatures are faked, so state on chain never changes.
// Proves the Workbench's states and transitions, not the wallet itself.
//   node scripts/flow-mock.mjs <outdir>   (dev server on :5173; run from web/)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const out = process.argv[2] ?? 'flow';
const PLAYER = 'g1dnvk044s2ed06cxfvvr2p8klvxdvsh4jt45wx3';
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(addr => {
  const signed = [];
  window.__signed = signed;
  const ok = (type, data) => Promise.resolve({ code: 0, status: 'success', type, message: 'ok', data });
  window.adena = {
    version: 'stand-in',
    AddEstablish: () => ok('CONNECTION_SUCCESS', {}),
    SwitchNetwork: id => ok('SWITCH_NETWORK_SUCCESS', { chainId: id }),
    AddNetwork: () => ok('ADD_NETWORK_SUCCESS', {}),
    GetAccount: () => ok('GET_ACCOUNT_SUCCESS', { address: addr, chainId: 'onyx-1' }),
    On: () => {},
    DoContract: req => { signed.push(req); return ok('TRANSACTION_SUCCESS', { hash: btoa('stand-in-' + signed.length), height: '1', deliverTx: { GasUsed: '4498196' } }); },
  };
}, PLAYER);
const step = async (name, fn) => { await fn(); await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, `${name}.png`) }); console.log('step', name); };

await page.goto('http://127.0.0.1:5173/cask/ledger', { waitUntil: 'networkidle' });
await page.waitForTimeout(4000);
await step('01-workbench-signed-out', async () => {});
await step('02-connected', () => page.locator('.ledger-pane').getByRole('button', { name: 'Connect Adena' }).click());
await page.waitForTimeout(5000);
await step('03-workbench', async () => {});
await step('04-dryrun-deploy', () => page.getByRole('button', { name: /Deploy your realm|Redeploy/ }).click());
await step('05-waiting-for-approval', () => page.getByRole('button', { name: 'Sign in Adena' }).click());
const signed = await page.evaluate(() => window.__signed);
console.log(JSON.stringify({ signed: signed.map(s => ({ type: s.messages[0].type, memo: s.memo, path: s.messages[0].value.package?.path ?? s.messages[0].value.pkg_path, files: s.messages[0].value.package?.files?.map(f => f.name) })), errors }, null, 1));
await browser.close();
