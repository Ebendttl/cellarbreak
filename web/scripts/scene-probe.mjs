#!/usr/bin/env node
// Loads the Gate 4 scene test in headless Chromium, waits for every asset, then
// samples the frame rate and writes poster images for the 2D fallback.
//   node scripts/scene-probe.mjs   (run from web/) [url] [--gpu]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const url = process.argv.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:4174/scene-test/';
const gpu = process.argv.includes('--gpu');
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright'))
  .filter(d => d.startsWith('chromium-')).map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);

const browser = await chromium.launch({ executablePath: exe, args: gpu ? ['--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const bytes = { total: 0, glb: 0, tex: 0 };
page.on('response', async r => {
  try {
    const len = Number(r.headers()['content-length'] ?? (await r.body()).length);
    bytes.total += len;
    if (r.url().endsWith('.glb')) bytes.glb += len;
    if (r.url().endsWith('.webp')) bytes.tex += len;
  } catch {}
});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });

await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sceneLoadedMs !== undefined, null, { timeout: 120000 });
const loadedMs = await page.evaluate(() => window.__sceneLoadedMs);
await page.waitForTimeout(6000);
const stats = await page.evaluate(() => window.__sceneStats);
const renderer = await page.evaluate(() => {
  const gl = document.querySelector('canvas').getContext('webgl2');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
});

fs.mkdirSync('public/assets/posters', { recursive: true });
await page.screenshot({ path: 'public/assets/posters/cellar-1440.png' });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'public/assets/posters/cellar-390.png' });
await browser.close();

console.log(JSON.stringify({ renderer, loadedMs, stats, transferredMB: +(bytes.total / 1048576).toFixed(2), glbMB: +(bytes.glb / 1048576).toFixed(2), texMB: +(bytes.tex / 1048576).toFixed(2), errors }, null, 2));
