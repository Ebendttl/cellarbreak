#!/usr/bin/env node
// The stand-in playthrough: real Onyx reads, a stand-in window.adena that fakes
// signatures (Adena's documented response shapes), so the chain never changes.
//   A. a fresh player: auto-connect, Get instance (dry run, signed message)
//   B. a player who robbed Cask II on v2: Robbed panel, Reset and play again,
//      Redeploy, Run, Claim, the heist cinematic, the card, Replay
// Exits non-zero on the first broken step.
//   node scripts/flow-mock.mjs [outdir]   (dev server on :5173; run from web/)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const out = process.argv[2] ?? 'flow';
const URL = process.env.URL ?? 'http://127.0.0.1:5173';
const FRESH = 'g1dnvk044s2ed06cxfvvr2p8klvxdvsh4jt45wx3'; // no v2 instance
const ROBBER = 'g15z2m3xyry09vx2ye4gcnxemv5n2f3tf5vjed2l'; // solved ledger on v2 (docs/DEPLOYMENTS.md)
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function player(addr) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' @ ' + page.url() + (e.stack ? ' ' + e.stack.split('\n')[1] : '')));
  await page.addInitScript(a => {
    const signed = [];
    window.__signed = signed;
    const ok = (type, data) => Promise.resolve({ code: 0, status: 'success', type, message: 'ok', data });
    window.adena = {
      version: 'stand-in',
      AddEstablish: () => ok('CONNECTION_SUCCESS', {}),
      SwitchNetwork: id => ok('SWITCH_NETWORK_SUCCESS', { chainId: id }),
      AddNetwork: () => ok('ADD_NETWORK_SUCCESS', {}),
      GetAccount: () => ok('GET_ACCOUNT_SUCCESS', { address: a, chainId: 'onyx-1' }),
      On: () => {},
      DoContract: req => { signed.push(req); return ok('TRANSACTION_SUCCESS', { hash: btoa('stand-in-' + signed.length), height: '1', deliverTx: { GasUsed: '4498196' } }); },
    };
  }, addr);
  return { page, errors };
}

let n = 0;
const shot = async (page, name) => page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}-${name}.png`) });
const fail = msg => { console.error('FAIL:', msg); process.exit(1); };
const expectVisible = async (loc, what) => { await loc.first().waitFor({ state: 'visible', timeout: 25_000 }).catch(() => fail(`${what} never appeared`)); console.log('ok:', what); };
const sign = async page => { await page.getByRole('button', { name: 'Sign in Adena' }).click(); await page.waitForTimeout(1500); };
const lastSigned = page => page.evaluate(() => { const s = window.__signed.at(-1); return s && { type: s.messages[0].type, memo: s.memo, ...s.messages[0].value }; });

// 0. the cold open plays on a fresh visit and any key skips to the final frame
{
  const { page, errors } = await player(FRESH);
  await page.goto(`${URL}/`, { waitUntil: 'domcontentloaded' });
  await expectVisible(page.locator('.cold'), 'cold open plays on a fresh visit');
  await page.waitForTimeout(800);
  await page.keyboard.press('Escape');
  await page.locator('.cold').waitFor({ state: 'detached', timeout: 10_000 }).catch(() => fail('a key did not skip the cold open'));
  await expectVisible(page.locator('.title-actions').getByRole('button', { name: /Descend/ }), 'skip lands on the final frame');
  // the brass lever: a first-visit hint, sound on when pulled, the score starts without errors
  await expectVisible(page.locator('.lever-hint'), 'first visit shows "Pull for sound"');
  await page.locator('.lever').click();
  if ((await page.locator('.lever').getAttribute('aria-pressed')) !== 'true') fail('the lever did not turn sound on');
  if (await page.locator('.lever-hint').count()) fail('the hint stayed after one pull');
  await page.waitForTimeout(2500);
  console.log('ok: lever pulled, score playing');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  if (await page.locator('.cold').count()) fail('cold open played twice in one session');
  console.log('ok: once per session');
  await page.goto(`${URL}/cask/ledger`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000); // the score crossfades to the workbench layer
  await page.locator('.lever').click(); // and off again, so later steps run silent
  if (errors.length) fail(`page errors: ${errors.join('; ')}`);
  await page.close();
}

// A. fresh player
{
  const { page, errors } = await player(FRESH);
  await page.goto(`${URL}/cask/ledger`, { waitUntil: 'networkidle' });
  await expectVisible(page.locator('.ledger-pane').getByRole('button', { name: 'Get instance' }), 'fresh player auto-connected, next step is Get instance');
  await page.locator('.ledger-pane').getByRole('button', { name: 'Get instance' }).click();
  await expectVisible(page.getByRole('dialog'), 'dry run shows the exact message');
  await shot(page, 'fresh-dryrun-instance');
  await sign(page);
  const m = await lastSigned(page);
  if (m?.func !== 'Instance' || !/cellar\/ledger\/v2$/.test(m.pkg_path) || m.memo !== 'tavern-heist:instance:ledger') fail(`instance message wrong: ${JSON.stringify(m)}`);
  console.log('ok: Instance signed against', m.pkg_path);
  if (errors.length) fail(`page errors: ${errors.join('; ')}`);
  await page.close();
}

// B. a robbed cask, played again
{
  const { page, errors } = await player(ROBBER);
  await page.goto(`${URL}/cask/ledger`, { waitUntil: 'networkidle' });
  await expectVisible(page.locator('.robbed'), 'robbed cask opens on the Robbed panel');
  await expectVisible(page.locator('.robbed-seal'), 'Robbed panel shows the seal');
  await shot(page, 'robbed');
  await page.getByRole('button', { name: 'Reset and play again' }).click();
  await sign(page);
  if ((await lastSigned(page))?.func !== 'Instance') fail('reset did not sign Instance');
  await expectVisible(page.getByRole('button', { name: 'Run the exploit' }), 'after reset, the live realm is ready to run');
  await page.getByRole('button', { name: 'Redeploy' }).click();
  await sign(page);
  // the deploy first asks Onyx for a free path, so its signature can lag the click
  await page.waitForFunction(() => window.__signed.at(-1)?.messages[0].type === '/vm.m_addpkg', null, { timeout: 30_000 }).catch(() => {});
  const d = await lastSigned(page);
  if (d?.type !== '/vm.m_addpkg' || d.memo !== 'tavern-heist:deploy:ledger') fail(`deploy message wrong: ${JSON.stringify(d?.type)}`);
  const files = d.package.files.map(f => f.name);
  if (files.join() !== [...files].sort().join()) fail('addpkg files not sorted');
  console.log('ok: Redeploy signed', d.package.path);
  await page.waitForTimeout(4000);
  await page.getByRole('button', { name: /Run the exploit|Run again/ }).first().click();
  await sign(page);
  if ((await lastSigned(page))?.func !== 'Run') fail('run did not sign Run');
  console.log('ok: Run signed');
  await expectVisible(page.getByRole('button', { name: 'Claim the cask' }), 'after the run, next step is Claim');
  await page.getByRole('button', { name: 'Claim the cask' }).click();
  await sign(page);
  await page.waitForURL('**/heist/ledger', { timeout: 20_000 }).catch(() => fail('claim did not open the heist'));
  console.log('ok: Claim opened the heist (hub reports the solve)');
  await page.waitForTimeout(2500);
  await shot(page, 'heist-cinematic');
  await expectVisible(page.getByRole('button', { name: /Replay the heist/ }), 'the card follows the cinematic');
  await shot(page, 'heist-card');
  await expectVisible(page.locator('.heist-card .thief-title'), 'the card shows the thief\'s title');
  await page.getByRole('button', { name: /Replay the heist/ }).click();
  await expectVisible(page.locator('.stage, .cut'), 'Replay plays the cinematic again');
  if (errors.length) fail(`page errors: ${errors.join('; ')}`);
  await page.close();
}

await browser.close();
console.log('PASS: stand-in playthrough');
