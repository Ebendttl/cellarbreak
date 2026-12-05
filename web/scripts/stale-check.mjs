#!/usr/bin/env node
// Regression: a stale 'submitting' deploy in storage, and a cancelled signature,
// must both leave no pending realm.   node scripts/stale-check.mjs  (dev server on :5173)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PLAYER = 'g1dnvk044s2ed06cxfvvr2p8klvxdvsh4jt45wx3';
const KEY = `th.deploy.ledger.${PLAYER}`;
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(([addr, key]) => {
  // the state the user saw: a pending deploy left behind by a cancelled request
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem(key, JSON.stringify({ path: `gno.land/r/${addr}/heist02`, status: 'submitting', since: 0 }));
    sessionStorage.setItem('seeded', '1');
  }
  const ok = (type, data) => Promise.resolve({ code: 0, status: 'success', type, message: 'ok', data });
  window.adena = {
    AddEstablish: () => ok('CONNECTION_SUCCESS', {}), SwitchNetwork: id => ok('SWITCH_NETWORK_SUCCESS', { chainId: id }),
    AddNetwork: () => ok('ADD_NETWORK_SUCCESS', {}), GetAccount: () => ok('GET_ACCOUNT_SUCCESS', { address: addr, chainId: 'onyx-1' }), On: () => {},
    // the user cancels in Adena
    DoContract: () => Promise.resolve({ code: 4001, status: 'failure', type: 'TRANSACTION_REJECTED', message: 'User rejected the transaction', data: {} }),
  };
}, [PLAYER, KEY]);
const realmRow = () => page.locator('.rows div', { hasText: 'realm' }).count();
await page.goto('http://127.0.0.1:5173/cask/ledger', { waitUntil: 'networkidle' });
await page.locator('.ledger-pane').getByRole('button', { name: 'Connect Adena' }).click();
await page.waitForTimeout(5000);
const afterLoad = { realmRows: await realmRow(), stored: await page.evaluate(k => localStorage.getItem(k), KEY) };
await page.getByRole('button', { name: 'Deploy your realm' }).click();
await page.getByRole('button', { name: 'Sign in Adena' }).click();
await page.waitForTimeout(3000);
const afterCancel = { realmRows: await realmRow(), stored: await page.evaluate(k => localStorage.getItem(k), KEY), nextStep: await page.locator('.next-step .btn-brass').innerText() };
await page.reload({ waitUntil: 'networkidle' });
await page.locator('.ledger-pane').getByRole('button', { name: 'Connect Adena' }).click();
await page.waitForTimeout(5000);
const afterReload = { realmRows: await realmRow(), stored: await page.evaluate(k => localStorage.getItem(k), KEY) };
console.log(JSON.stringify({ afterLoad, afterCancel, afterReload }, null, 1));
await browser.close();
