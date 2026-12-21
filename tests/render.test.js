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
