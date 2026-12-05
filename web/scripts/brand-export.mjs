#!/usr/bin/env node
// Renders the brand set's raster exports from the SVG masters in public/brand/,
// with the game's own fonts and cellar render. Run from web/: node scripts/brand-export.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const pub = path.resolve('public');
const out = path.join(pub, 'brand');
const exe = fs.readdirSync(path.join(os.homedir(), '.cache/ms-playwright')).filter(d => d.startsWith('chromium-'))
  .map(d => path.join(os.homedir(), '.cache/ms-playwright', d, 'chrome-linux64/chrome')).find(fs.existsSync);

const base = `<base href="file://${pub}/">
<style>
@font-face{font-family:Fell;src:url(fonts/im-fell-english-400-latin.woff2)}
@font-face{font-family:Fell;font-style:italic;src:url(fonts/im-fell-english-400-italic-latin.woff2)}
@font-face{font-family:Fig;src:url(fonts/figtree-400-latin.woff2)}
html,body{margin:0;background:transparent}
.word{font-family:Fell;color:#efe3c8;line-height:1;white-space:nowrap;font-kerning:normal}
.word i{color:#e8b04a;font-style:italic;margin-left:.04em}
/* hand kerning: T over a, and the italic H after the space */
.word .ta{margin-left:-.06em}
.tag{font-family:Fig;color:#b3a58c}
</style>`;
const word = '<span class=word>T<span class=ta>avern</span> <i>Heist</i></span>';

const jobs = [
  // [file, width, height, html, transparent?]. App icons are full-bleed: platforms round the corners.
  ['icon-1024.png', 1024, 1024, `<div style="background:#0c0a08;width:1024px;height:1024px"><img src="brand/mark.svg" width=1024 style="display:block"></div>`],
  ['icon-512.png', 512, 512, `<div style="background:#0c0a08;width:512px;height:512px"><img src="brand/mark.svg" width=512 style="display:block"></div>`],
  ['apple-touch-icon.png', 180, 180, `<div style="background:#0c0a08;width:180px;height:180px"><img src="brand/mark.svg" width=180 style="display:block"></div>`],
  // DoraHacks only: a warm field so the tile pops on DoraHacks' dark cards. Not the site icon.
  ['dorahacks-avatar-512.png', 512, 512, `<img src="brand/dorahacks-avatar.svg" width=512 style="display:block">`],
  ['dorahacks-avatar-1024.png', 1024, 1024, `<img src="brand/dorahacks-avatar.svg" width=1024 style="display:block">`],
  ['favicon-32.png', 32, 32, `<img src="brand/mark-small.svg" width=32>`, true],
  ['favicon-16.png', 16, 16, `<img src="brand/mark-small.svg" width=16>`, true],
  ['lockup-horizontal.png', 1200, 300, `<div style="display:flex;align-items:center;gap:44px;height:300px;padding:0 40px">
    <img src="brand/mark-bare.svg" width=220>${word.replace('class=word', 'class=word style="font-size:150px"')}</div>`, true],
  ['lockup-stacked.png', 700, 640, `<div style="display:flex;flex-direction:column;align-items:center;gap:36px;padding-top:40px">
    <img src="brand/mark-bare.svg" width=420>${word.replace('class=word', 'class=word style="font-size:118px"')}</div>`, true],
  ['readme-header.png', 1280, 320, `<div style="height:320px;background:radial-gradient(ellipse at 30% 40%,#2c2017,#0c0a08 70%);display:flex;align-items:center;gap:40px;padding:0 64px">
    <img src="brand/mark-bare.svg" width=210><div>${word.replace('class=word', 'class=word style="font-size:120px"')}
    <div class=tag style="font-size:30px;margin-top:18px">A security wargame for gno.land</div></div></div>`],
  ['og-card.png', 1200, 630, `<div style="width:1200px;height:630px;position:relative;background:#0c0a08 url(assets/posters/cellar-1440.webp) center/cover">
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(12,10,8,.94) 0%,rgba(12,10,8,.82) 45%,rgba(12,10,8,.15) 100%)"></div>
    <div style="position:absolute;left:72px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:26px">
      <img src="brand/mark-bare.svg" width=180>${word.replace('class=word', 'class=word style="font-size:112px"')}
      <div class=tag style="font-size:34px;color:#efe3c8">A security wargame for gno.land</div>
      <div class=tag style="font-size:24px">Eight vulnerable realms. Write the exploit. Earn the seal.</div></div></div>`],
  // DoraHacks BUIDL cover, 16:9
  ['dorahacks-cover.png', 1920, 1080, `<div style="width:1920px;height:1080px;position:relative;background:#0c0a08 url(assets/posters/title-1440.webp) center/cover">
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(12,10,8,.55),rgba(12,10,8,.95) 75%)"></div>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px">
      <img src="brand/mark-bare.svg" width=360>${word.replace('class=word', 'class=word style="font-size:170px"')}
      <div class=tag style="font-size:44px;color:#efe3c8">A security wargame for gno.land</div>
      <div class=tag style="font-size:30px">Rob eight vulnerable realms on Onyx. Earn an on-chain wax seal.</div></div></div>`],
];

const browser = await chromium.launch({ executablePath: exe });
for (const [file, w, h, html, transparent] of jobs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const tmp = path.join(os.tmpdir(), `brand-${file}.html`);
  fs.writeFileSync(tmp, `<!doctype html><meta charset=utf-8>${base}<body>${html}</body>`);
  await page.goto(`file://${tmp}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, file), omitBackground: !!transparent });
  await page.close();
  fs.rmSync(tmp);
  console.log('wrote', file);
}
await browser.close();
