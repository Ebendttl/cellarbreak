#!/usr/bin/env node
// Captures the 2D-fallback posters from the composed 3D cellar (?poster hides the UI).
//   node scripts/posters.mjs    (dev server on :5173; run from web/)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [route, name, w, h] of [['/cellar?poster', 'cellar', 1440, 900], ['/?poster', 'title', 1440, 900], ['/cellar?poster', 'cellar', 780, 1688]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://127.0.0.1:5173' + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(25000);
  const file = `public/assets/posters/${name}-${w}.png`;
  await page.screenshot({ path: file });
  console.log(file);
  await page.close();
}
await browser.close();
