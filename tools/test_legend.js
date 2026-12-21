#!/usr/bin/env node
// Legend audit: renders every room of every game in several states (light on and off) and zooms (audit mode tags each drawn element),
// then fails if any element is drawn without a legend entry, if the legend lists a mark that isn't drawn,
// or if audit tagging changed the drawing. Usage: node tools/test_legend.js
'use strict';
const path = require('path'), root = path.join(__dirname, '..');
const Z = require(path.join(root, 'zmap.js')), A = require(path.join(root, 'atlas.json')), IT = require(path.join(root, 'items.json'));

const DRAW = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'use', 'text', 'image']);
const HIDDEN = new Set(['defs', 'style', 'mask', 'filter', 'pattern', 'clipPath', 'radialGradient', 'linearGradient', 'symbol']);
const BASE = new Set(['void', 'terrain', 'label', 'vignette']);   // terrain, room names and frame: not legend marks
const ZOOMS = ['player', 'region', 'world'];

// item names covering every icon
const NAMES = [...new Set([].concat(...Object.values(IT.games).map(g => Object.values(g).map(o => o.n)),
  ['troll', 'thief', 'cyclops', 'bat', 'front door', 'window', 'rose', 'coal', 'plank', 'chain', 'mirror', 'cloak', 'violin', 'small mailbox', 'trophy case', 'wooden table', 'sarcophagus', 'marble statue', 'widget']))];

function states(g) {
  const rooms = A[g].rooms, ids = Object.keys(rooms), all = [];
  for (const k of ids) for (const d of Object.keys(rooms[k].x || {})) all.push(k + ':' + d);
  let c = 0; const seen = {};   // 0-7 objects per room, every name used in each game
  ids.forEach((k, i) => { const n = i % 8; if (n) seen[k] = Array.from({length: n}, () => NAMES[c++ % NAMES.length]); });
  const exam = NAMES.filter((_, i) => i % 2), full = {visited: ids, found: all, trav: all, seen, exam, moves: 1};
  return here => [
    {here, visited: [here], moves: 1},
    {...full, here, light: true},
    {...full, here, blind: [here], light: true},
    {...full, here, blind: [here]},
    {...full, here, blind: ids.filter((k, i) => i % 3 === 0 && k !== here)},
    {...full, here, visited: ids.filter((k, i) => i % 2 === 0 || k === here)}
  ];
}

// walk the audit SVG: collect drawn keys, find untagged drawing, and rebuild the SVG without audit wrappers
function scan(svg) {
  const stack = [], keys = new Set(), base = new Set(), bad = [], out = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g; let m, last = 0;
  while ((m = re.exec(svg))) {
    out.push(svg.slice(last, m.index)); last = re.lastIndex;
    const [tok, close, tag, attrs, self] = m;
    if (close) { const e = stack.pop(); if (!e || e.tag !== tag) throw new Error('unbalanced </' + tag + '>'); if (!e.wrap) out.push(tok); continue; }
    const k = (attrs.match(/ data-k="([^"]+)"/) || [])[1], b = (attrs.match(/ data-b="([^"]+)"/) || [])[1];
    const top = stack[stack.length - 1] || {}, e = {tag, wrap: !!(k || b), hidden: top.hidden || HIDDEN.has(tag), inText: top.inText || tag === 'text', k: k || top.k, b: b || top.b};
    if (k) keys.add(k); if (b) base.add(b);
    if (DRAW.has(tag) && !e.hidden && !top.inText && !e.k && !e.b) bad.push(tok.slice(0, 90));
    if (!e.wrap) out.push(tok);
    if (!self) stack.push(e);
  }
  out.push(svg.slice(last));
  if (stack.length) throw new Error('unclosed <' + stack[stack.length - 1].tag + '>');
  return {keys, base, bad, plain: out.join('')};
}

function run() {
  const fails = [], used = {}; let n = 0;
  const fail = (where, msg) => { if (fails.length < 25) fails.push(where + ': ' + msg); fails.n = (fails.n || 0) + 1; };
  for (const k of Object.keys(Z.GL)) if (!Z.legendEntry(k)) fail('registry', 'no legend entry for ' + k);
  for (const k of Object.keys(Z.GL).concat(Object.keys(Z.ICON).map(i => 'i:' + i))) { const e = Z.legendEntry(k); if (e && e[1].length > 15) fail('registry', `label too long for the legend grid: ${e[1]}`); }
  const iconsHit = new Set(NAMES.map(Z.iconFor));
  for (const ic of Object.keys(Z.ICON)) { if (!iconsHit.has(ic)) fail('icons', 'no test name draws icon ' + ic); if (!Z.legendEntry('i:' + ic)) fail('icons', 'no legend label for icon ' + ic); }
  for (const g in A) {
    const mk = states(g);
    for (const here of Object.keys(A[g].rooms)) mk(here).forEach((st, si) => {
      for (const zoom of ZOOMS) {
        const where = `${g} ${here} state${si} ${zoom}`, opt = {zoom, idp: 'zt'};
        const r = Z.render(A[g], st, {...opt, audit: true}), plain = Z.render(A[g], st, opt), s = scan(r.svg); n++;
        for (const t of s.bad) fail(where, 'drawn without legend entry: ' + t);
        for (const b of s.base) if (!BASE.has(b)) fail(where, 'unknown base layer ' + b);
        for (const k of s.keys) { used[k] = (used[k] || 0) + 1; if (!r.legend.includes(k)) fail(where, 'drawn but not in legend: ' + k); }
        for (const k of r.legend) if (!s.keys.has(k)) fail(where, 'in legend but not drawn: ' + k);
        if (r.legend.join() !== plain.legend.join()) fail(where, 'legend differs in audit mode');
        if (s.plain !== plain.svg) fail(where, 'audit tags changed the drawing');
        const lg = Z.renderLegend(r.legend, {idp: 'lg'}).svg, cnt = (lg.match(/class="lgt"/g) || []).length;
        if (cnt !== r.legend.length) fail(where, `legend shows ${cnt} of ${r.legend.length} entries`);
      }
    });
  }
  const never = Object.keys(Z.GL).concat(Object.keys(Z.ICON).map(k => 'i:' + k)).filter(k => !used[k]);
  console.log(`renders ${n}, mark kinds drawn ${Object.keys(used).length}` + (never.length ? `, never drawn by the atlas: ${never.join(' ')}` : ''));
  if (fails.length) { console.log(`FAIL (${fails.n})\n` + fails.join('\n')); process.exit(1); }
  console.log('PASS: every drawn element has a legend entry; every legend entry is drawn');
}

if (require.main === module) run();
module.exports = {states, scan, NAMES};
