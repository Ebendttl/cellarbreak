#!/usr/bin/env node
// Screenshots app routes in headless Chromium (software GL) and reports console errors.
//   node scripts/shoot.mjs <outdir> <route>[@WxH] ...   (run from web/)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [out, ...routes] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://127.0.0.1:5173';
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const spec of routes) {
  const [route, size = '1440x900'] = spec.split('@');
  const [w, h] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
  if (process.env.WATCH) await page.addInitScript(a => localStorage.setItem('th.watch', JSON.stringify(a)), process.env.WATCH);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + route, { waitUntil: 'networkidle', timeout: 90000 }).catch(e => errors.push('goto: ' + e.message));
  await page.waitForTimeout(Number(process.env.WAIT ?? 6000));
  const file = path.join(out, `${route.replace(/[^a-z0-9]+/gi, '_') || 'root'}-${w}.png`);
  await page.screenshot({ path: file });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log(JSON.stringify({ route, size, file, overflowX: overflow, errors: errors.slice(0, 6) }));
  await page.close();
}
await browser.close();
