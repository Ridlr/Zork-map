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

// triangles drawn vs. known exits that lead somewhere unexplored (between explored rooms every exit is a passage)
const marks = (atlas, st, sheet) => (Z.render(atlas, st, {zoom: 'world', sheet, audit: true}).svg.match(/data-k="exit"/g) || []).length;
function expected(rooms, visited, sheet, found) {
  const on = k => rooms[k] && (rooms[k].s || 'main') === sheet; let n = 0;
  for (const k of visited.filter(on)) {
    const to = {};
    for (const [d, v] of Object.entries(rooms[k].x || {})) { const [t, kind = '', side] = v.split('|'); if (!kind.endsWith('!') || found.includes(k + ':' + d)) (to[t] = to[t] || []).push([d, side]); }
    for (const t in to) {
      const c = to[t].filter(([d]) => /^[ns]?[ew]?$/.test(d)).length, seen = t !== k && visited.includes(t) && on(t);
      n += t === k ? Math.max(0, c - 1) : c ? (seen ? 0 : c) : !seen && to[t].some(([d, side]) => side || (!/^[ud]$/.test(d) && on(t))) && !/^[ud]$/.test(to[t][0][0]) ? 1 : 0;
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

test('several ways between two rooms: a passage each once both are explored', () => {
  const b = {n: 'Loft', t: 'stone', p: [1, 0], x: {s: 'A', w: 'A'}}, a = {n: 'Quay', t: 'stone', p: [0, 1], x: {n: 'B', e: 'B'}};
  // [triangles, passages]
  const at = (A, st, B) => { const r = {rooms: {A, B: B || b}}, s = {here: 'A', visited: ['A', 'B'], ...st}; return [marks(r, s, 'main'), ((Z.render(r, s, {idp: 'q'}).svg.match(/id="qCstone" d="([^"]*)"/) || [])[1] || '').split('M').length - 1]; };
  assert.deepStrictEqual(at(a, {visited: ['A']}), [2, 2]);
  assert.deepStrictEqual(at(a), [0, 2]); assert.deepStrictEqual(at(a, {visited: ['B', 'A']}), [0, 2]);
  assert.deepStrictEqual(at(a, {}, {...b, x: {s: 'A'}}), [0, 2]); assert.deepStrictEqual(at({...a, x: {n: 'B'}}, {}), [0, 2]);
  const one = {...b, x: {s: 'A'}}, sec = {...a, x: {n: 'B', e: 'B|door!'}};
  assert.deepStrictEqual(at(sec, {}, one), [0, 1]); assert.deepStrictEqual(at(sec, {visited: ['A']}), [1, 1]); assert.deepStrictEqual(at(sec, {found: ['A:e']}, one), [0, 2]);
  assert.deepStrictEqual(at({...a, mz: 1}, {trav: ['A:e>B']}, one), [0, 1]); assert.deepStrictEqual(at({...a, mz: 1}, {trav: ['A:e>B', 'A:n>B']}, one), [0, 2]);
  // the passage uses the way tried, not an untried one
  const svg = A => Z.render({rooms: {A, B: one}}, {here: 'A', visited: ['B', 'A'], trav: ['A:e>B']}, {idp: 'q'}).svg;
  assert.strictEqual(svg({...a, mz: 1}), svg({...a, x: {e: 'B'}}));
});

// Safari hides the whole map when a filtered layer exceeds about 16 million pixels
test('filters never reach far beyond the drawn part, however large the map', () => {
  for (const g in A) {
    const R = A[g].rooms, ids = Object.keys(R), st = {here: ids[0], visited: ids}, opt = {zoom: 'world', sheet: R[ids[0]].s || 'main'};
    const full = Z.render(A[g], st, opt).view, [x, y, w, h] = full;
    for (const win of [undefined, [x + w / 3, y + h / 3, 300.5, 400.5]]) {
      const r = Z.render(A[g], st, {...opt, win}), v = r.view, used = new Set((r.svg.match(/filter="url\(#[^)]+/g) || []).map(s => s.slice(13)));
      if (win) assert.ok(v[0] <= win[0] && v[1] <= win[1] && v[0] + v[2] >= win[0] + win[2] && v[2] < win[2] + 3 && v[3] < win[3] + 3, 'window');
      for (const f of r.svg.match(/<filter [^>]*filterUnits[^>]*>/g)) { const n = k => +f.match(new RegExp(' ' + k + '="([-\\d.]+)"'))[1]; assert.ok(n('width') <= v[2] + 80 + w * .13 && n('height') <= v[3] + 80 + w * .13, f); used.delete(f.match(/id="([^"]+)"/)[1]); }
      // any other filter in use: the parchment rectangle or small shapes, never a whole group
      for (const id of used) assert.ok(!new RegExp(`<g [^>]*filter="url\\(#${id}\\)`).test(r.svg), 'unbounded filter on a group: ' + id);
    }
  }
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
