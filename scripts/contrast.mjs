#!/usr/bin/env node
// Checks every text/background pair the design system uses against WCAG 2.x.
// Usage: node scripts/contrast.mjs [web/public/styles/tokens.css]
import fs from 'node:fs';

const file = process.argv[2] ?? 'web/public/styles/tokens.css';
const css = fs.readFileSync(file, 'utf8');
const tok = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(m => [m[1], m[2]]));

// [text, background, use, minimum ratio]: 4.5 for body text, 3 for large text and UI glyphs.
const pairs = [
  ['parchment', 'soot', 'body text on the cellar', 4.5],
  ['parchment', 'oak', 'text on oak panels', 4.5],
  ['parchment', 'oak-raised', 'text on raised oak', 4.5],
  ['ash', 'soot', 'secondary text on the cellar', 4.5],
  ['ash', 'oak', 'secondary text on oak', 4.5],
  ['amber', 'soot', 'candle-lit text, links', 4.5],
  ['amber', 'oak', 'links on oak', 4.5],
  ['verdigris', 'soot', 'chain-live / success text', 4.5],
  ['verdigris', 'oak', 'success on oak', 4.5],
  ['ember', 'soot', 'alarm text', 4.5],
  ['ember', 'oak', 'alarm text on oak', 4.5],
  ['ink', 'paper', 'case-file text on parchment', 4.5],
  ['ink-faded', 'paper', 'case-file notes', 4.5],
  ['oxblood', 'paper', 'wax-red marks on parchment', 4.5],
  ['soot', 'amber', 'primary button label', 4.5],
  ['parchment', 'oxblood', 'danger button label', 4.5],
  ['amber', 'soot', 'focus ring vs ground', 3],
];

const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

let fail = 0;
for (const [fg, bg, use, min] of pairs) {
  if (!tok[fg] || !tok[bg]) { console.log(`MISSING  --${fg} / --${bg}`); fail++; continue; }
  const r = ratio(tok[fg], tok[bg]);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1 (min ${min})  --${fg} on --${bg}  ${use}`);
}
console.log(fail ? `\n${fail} pair(s) fail` : '\nall pairs pass WCAG AA');
process.exit(fail ? 1 : 0);
