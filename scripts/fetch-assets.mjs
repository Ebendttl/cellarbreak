#!/usr/bin/env node
// Downloads the CC0 source assets for Tavern Heist into assets-src/ so the asset
// pipeline is reproducible. Every asset here is CC0 (Poly Haven); each one also
// gets a row in docs/ASSETS.md. Re-running skips files already on disk.
//
//   node scripts/fetch-assets.mjs            # everything
//   node scripts/fetch-assets.mjs --list     # print the manifest only
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'assets-src/polyhaven';
const API = 'https://api.polyhaven.com';

// [id, kind, resolution, why]
const MANIFEST = [
  ['wooden_lounge', 'hdri', '1k', 'warm wooden interior light for the cellar'],
  ['oak_wood_planks', 'texture', '1k', 'the workbench and floor boards'],
  ['castle_brick_07', 'texture', '1k', 'cellar walls'],
  ['clay_plaster', 'texture', '1k', 'plastered arches'],
  ['wine_barrel_01', 'model', '1k', 'the cask (stand-in hero prop)'],
  ['wooden_barrels_01', 'model', '1k', 'cask racks'],
  ['treasure_chest', 'model', '1k', 'the lockbox'],
  ['wooden_lantern_01', 'model', '1k', 'hanging lantern'],
  ['wooden_candlestick', 'model', '1k', 'candles on the table'],
  ['wooden_crate_01', 'model', '1k', 'filler'],
  ['wooden_crate_02', 'model', '1k', 'filler'],
  ['wooden_bucket_01', 'model', '1k', 'filler'],
  ['wine_bottles_01', 'model', '1k', 'the bar shelf'],
  ['wooden_stool_02', 'model', '1k', 'bar stools'],
  ['round_wooden_table_01', 'model', '1k', 'the workbench table'],
  ['garden_gnome', 'model', '1k', 'Barkeep stand-in (static)'],
];

async function json(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'tavern-heist-asset-fetch' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function download(url, dst) {
  if (fs.existsSync(dst) && fs.statSync(dst).size > 0) return 'cached';
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
      return 'ok';
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise(res => setTimeout(res, 1500 * attempt));
    }
  }
}

// Collects {url, rel} for one asset at one resolution.
function filesFor(kind, files, res) {
  if (kind === 'hdri') {
    const f = files.hdri[res].hdr;
    return [{ url: f.url, rel: path.basename(f.url) }];
  }
  if (kind === 'model') {
    const g = files.gltf[res].gltf;
    const out = [{ url: g.url, rel: path.basename(g.url) }];
    for (const [rel, f] of Object.entries(g.include)) out.push({ url: f.url, rel });
    return out;
  }
  // texture: diffuse, OpenGL normal, packed AO/rough/metal, as jpg
  const out = [];
  for (const map of ['Diffuse', 'nor_gl', 'arm']) {
    const f = files[map]?.[res]?.jpg;
    if (f) out.push({ url: f.url, rel: path.basename(f.url) });
  }
  return out;
}

// Kenney packs (CC0, kenney.nl). The site hands out a short-lived signed link to a
// visitor holding the asset page's session cookie, the same "continue without
// donating" path a browser takes.
const KENNEY = [
  ['rpg-audio', 'coins, doors, locks, leather, cloth'],
  ['casino-audio', 'dice, chips, cards'],
  ['impact-sounds', 'wood and metal hits, the cask door'],
  ['interface-sounds', 'UI clicks and confirms'],
];

async function fetchKenney(slug) {
  const dst = path.join('assets-src/kenney', `${slug}.zip`);
  if (fs.existsSync(dst) && fs.statSync(dst).size > 0) return dst;
  const ua = { 'User-Agent': 'Mozilla/5.0 (tavern-heist asset fetch)' };
  const page = await fetch(`https://kenney.nl/assets/${slug}`, { headers: ua });
  const cookie = page.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  const id = Buffer.from(`assets/${slug}`).toString('hex');
  const link = await (await fetch(`https://kenney.nl/download-link/${id}`, {
    headers: { ...ua, Cookie: cookie, Referer: `https://kenney.nl/assets/${slug}` },
  })).json();
  if (!link.url) throw new Error(`kenney ${slug}: ${JSON.stringify(link)}`);
  await download(link.url, dst);
  return dst;
}

const listOnly = process.argv.includes('--list');
for (const [slug, why] of KENNEY) {
  if (listOnly) { console.log(`audio    ${slug.padEnd(24)}     ${why}`); continue; }
  const dst = await fetchKenney(slug);
  console.log(`audio    ${slug.padEnd(24)} ${(fs.statSync(dst).size / 1024).toFixed(0).padStart(6)} KB  Kenney (CC0)`);
}
const report = [];
for (const [id, kind, res, why] of MANIFEST) {
  if (listOnly) { console.log(`${kind.padEnd(8)} ${id.padEnd(24)} ${res}  ${why}`); continue; }
  const [info, files] = await Promise.all([json(`${API}/info/${id}`), json(`${API}/files/${id}`)]);
  let bytes = 0;
  for (const f of filesFor(kind, files, res)) {
    const dst = path.join(OUT, id, f.rel);
    await download(f.url, dst);
    bytes += fs.statSync(dst).size;
  }
  const authors = Object.keys(info.authors ?? {}).join(', ');
  report.push({ id, kind, res, why, authors, url: `https://polyhaven.com/a/${id}`, bytes });
  console.log(`${kind.padEnd(8)} ${id.padEnd(24)} ${(bytes / 1024).toFixed(0).padStart(6)} KB  ${authors}`);
}
if (!listOnly) {
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(report, null, 2));
  console.log(`\n${report.length} assets in ${OUT}, ${(report.reduce((a, r) => a + r.bytes, 0) / 1048576).toFixed(1)} MB (all CC0, Poly Haven)`);
}
