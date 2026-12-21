'use strict';
// renderer and bundle: node --test tests/
const {test} = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), {pathToFileURL} = require('url');
const ROOT = path.join(__dirname, '..'), Z = require(path.join(ROOT, 'zmap.js')), A = require(path.join(ROOT, 'atlas.json'));

test('every room renders cleanly at every zoom', () => {
  for (const g in A) {
    const ids = Object.keys(A[g].rooms);
    for (const here of ids) for (const [visited, blind] of [[[here], []], [ids, []], [ids, [here]]]) for (const zoom of ['player', 'region', 'world']) {
      const r = Z.render(A[g], {here, visited, blind, seen: {}, found: [], trav: [], moves: 1}, {zoom});
      assert.ok(!/NaN|undefined|Infinity/.test(r.svg) && r.view.every(Number.isFinite), `${g} ${here} ${zoom}`);
    }
  }
});

// triangles drawn vs. known compass exits minus the ones a corridor shows (one per explored neighbour)
const marks = (atlas, st, sheet) => (Z.render(atlas, st, {zoom: 'world', sheet, audit: true}).svg.match(/data-k="exit"/g) || []).length;
function expected(rooms, visited, sheet, found) {
  const on = k => rooms[k] && (rooms[k].s || 'main') === sheet; let n = 0;
  for (const k of visited.filter(on)) {
    const to = {};
    for (const [d, v] of Object.entries(rooms[k].x || {})) { const [t, kind = '', side] = v.split('|'); if (!kind.endsWith('!') || found.includes(k + ':' + d)) (to[t] = to[t] || []).push([d, side]); }
    for (const t in to) {
      const c = to[t].filter(([d]) => /^[ns]?[ew]?$/.test(d)).length, seen = t === k || (visited.includes(t) && on(t));
      n += c ? c - (seen ? 1 : 0) : !seen && to[t].some(([d, side]) => side || (!/^[ud]$/.test(d) && on(t))) && !/^[ud]$/.test(to[t][0][0]) ? 1 : 0;
    }
  }
  return n;
}

test('every known exit is marked, secret ones only once found', () => {
  for (const g in A) {
    const R = A[g].rooms, ids = Object.keys(R), trav = ids.flatMap(k => Object.keys(R[k].x || {}).map(d => `${k}:${d}>`)), all = trav.map(t => t.slice(0, -1));
    for (const here of ids) { const sheet = R[here].s || 'main'; assert.strictEqual(marks(A[g], {here, visited: [here], trav}, sheet), expected(R, [here], sheet, []), `${g} ${here}`); }
    for (const sheet of new Set(ids.map(k => R[k].s || 'main'))) for (const found of [[], all]) {
      const here = ids.find(k => (R[k].s || 'main') === sheet);
      assert.strictEqual(marks(A[g], {here, visited: ids, trav, found}, sheet), expected(R, ids, sheet, found), `${g} ${sheet} found ${found.length}`);
    }
  }
});

test('second exits to the same room: marked, unless secret or untried in a maze', () => {
  const at = (rooms, st) => marks({rooms}, {here: 'A', visited: ['A', 'B'], ...st}, 'main');
  const a = {n: 'Quay', t: 'stone', p: [0, 1], x: {n: 'B', e: 'B'}}, b = {n: 'Loft', t: 'stone', p: [0, 0], x: {s: 'A'}};
  assert.strictEqual(at({A: a, B: b}, {visited: ['A']}), 2);
  assert.strictEqual(at({A: a, B: b}), 1);
  const sec = {...a, x: {n: 'B', e: 'B|door!'}};
  assert.strictEqual(at({A: sec, B: b}), 0); assert.strictEqual(at({A: sec, B: b}, {found: ['A:e']}), 1);
  const mz = {...a, mz: 1};
  assert.strictEqual(at({A: mz, B: b}, {trav: ['A:e>B']}), 0); assert.strictEqual(at({A: mz, B: b}, {trav: ['A:e>B', 'A:n>B']}), 1);
  // the corridor uses the way tried, not an untried one
  const svg = A => Z.render({rooms: {A, B: b}}, {here: 'A', visited: ['B', 'A'], trav: ['A:e>B']}, {idp: 'q'}).svg;
  assert.strictEqual(svg(mz), svg({...a, x: {e: 'B'}}));
});

test('a sheet with nothing explored renders an empty map', () => {
  const r = Z.render(A['1'], {here: 'WEST-OF-HOUSE', visited: ['WEST-OF-HOUSE']}, {sheet: 'under'});
  assert.deepStrictEqual(r.view, [0, 0, 300, 240]); assert.deepStrictEqual(r.legend, []); assert.ok(!/NaN/.test(r.svg));
});

test('separate widgets get separate svg ids', () => {
  const st = {here: 'WEST-OF-HOUSE', visited: ['WEST-OF-HOUSE'], moves: 1}, idOf = s => s.match(/id="([a-z0-9]+)"/)[1];
  assert.notStrictEqual(idOf(Z.render(A['1'], st, {zoom: 'player'}).svg), idOf(Z.render(A['1'], st, {zoom: 'region'}).svg));
  const names = Object.values(require(path.join(ROOT, 'items.json')).games['1']).map(i => i.n), seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(idOf(Z.renderInv({items: [{n: names[i % names.length]}], load: [i, 100]}).svg));
  assert.strictEqual(seen.size, 60);
});

test('renderer source avoids syntax older Safari cannot parse', () => {
  const src = fs.readFileSync(path.join(ROOT, 'zmap.js'), 'utf8');
  assert.ok(!/\(\?<[=!]/.test(src), 'regex lookbehind'); assert.ok(!/\?\?=|\|\|=|&&=/.test(src), 'logical assignment');
});

test('dist/zw.js matches the sources and loads', async () => {
  const {build} = require(path.join(ROOT, 'tools', 'build_cdn.js')), b = build();
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'dist', 'zw.js'), 'utf8'), b.out, 'stale bundle: run node tools/build_cdn.js');
  const m = await import(pathToFileURL(path.join(ROOT, 'dist', 'zw.js')).href);
  assert.strictEqual(m.src, b.src);
  const st = m.decode({g: '1', h: '00', v: '00', L: 1}); assert.strictEqual(st.here, Object.keys(A['1'].rooms)[0]); assert.strictEqual(st.light, true);
});
