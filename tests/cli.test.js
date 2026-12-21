'use strict';
// CLI behaviour: node --test tests/
const {test} = require('node:test'), assert = require('node:assert');
const {spawnSync} = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), CLI = path.join(ROOT, 'zork.js'), ATLAS = require(path.join(ROOT, 'atlas.json'));

function sandbox() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zork-')), env = {...process.env, ZORK_STATE: path.join(d, 'state.json'), ZORK_SAVE: path.join(d, 'save.html')};
  delete env.ZORK_ATLAS;
  const run = (...a) => { const r = spawnSync(process.execPath, [CLI, ...a], {env, encoding: 'utf8'}); return {code: r.status, out: r.stdout, err: r.stderr}; };
  const ok = (...a) => { const r = run(...a); assert.strictEqual(r.code, 0, `${a.join(' ')}: ${r.err}`); return r; };
  const bad = (...a) => assert.notStrictEqual(run(...a).code, 0, `${a.join(' ')} should fail`);
  const state = () => JSON.parse(fs.readFileSync(env.ZORK_STATE, 'utf8')), g = () => { const s = state(); return s.games[s.game]; };
  const saved = () => JSON.parse(fs.readFileSync(env.ZORK_SAVE, 'utf8').match(/<script type="application\/json" id="zsave">([\s\S]*?)<\/script>/)[1]);
  return {d, env, run, ok, bad, state, g, saved};
}

test('flags take no value and do not swallow the next word', () => {
  const t = sandbox(); t.ok('new', '1');
  t.ok('at', '--dark', 'KITCHEN'); assert.strictEqual(t.g().here, 'KITCHEN'); assert.ok(t.g().blind.includes('KITCHEN'));
  const a = t.ok('widget', '--inline', '--inv', 'world').out, b = t.ok('widget', 'world', '--inline', '--inv').out, c = t.ok('widget', '--inline', '--inv').out;
  assert.strictEqual(a, b); assert.notStrictEqual(a, c);
  t.ok('widget', '--inline', '--sheet=main'); t.bad('widget', '--sheet');
});

test('unknown commands and options fail; help succeeds', () => {
  const t = sandbox(); t.ok('new', '1');
  t.bad('tak', 'lamp'); t.bad('widget', '--bogus'); t.ok('help');
});

test('bad input is rejected', () => {
  const t = sandbox(); t.ok('new', '1');
  t.bad('score', 'abc'); t.bad('moves', '1.5'); t.bad('go', 'n', '--moves', 'x');
  t.bad('found', 'xyz'); t.bad('found', 'd');            // West of House has no exit down
  t.bad('light'); t.bad('light', 'lamp', 'bright');
  t.bad('drop', 'lamp'); t.bad('lose', 'lamp'); t.bad('take'); t.bad('see'); t.bad('at');
  t.bad('see', 'NOT-A-ROOM', 'ring');
  t.ok('score', '5'); assert.strictEqual(t.g().score, 5);
});

test('take removes the item from this room only', () => {
  const t = sandbox(); t.ok('new', '1');
  t.ok('see', 'knife'); t.ok('see', 'KITCHEN', 'knife'); t.ok('take', 'knife');
  assert.ok(!(t.g().seen['WEST-OF-HOUSE'] || []).includes('knife')); assert.deepStrictEqual(t.g().seen.KITCHEN, ['knife']);
  t.ok('drop', 'knife'); assert.deepStrictEqual(t.g().seen['WEST-OF-HOUSE'], ['knife']);
});

test('see and unsee accept room aliases', () => {
  const t = sandbox(); t.ok('new', '3');
  const [alias, room] = Object.entries(ATLAS['3'].alias)[0];
  t.ok('see', alias, 'ring'); assert.deepStrictEqual(t.g().seen[room], ['ring']);
  t.ok('see', alias.toLowerCase(), 'gem'); assert.deepStrictEqual(t.g().seen[room], ['ring', 'gem']);
  t.ok('unsee', alias, 'ring'); assert.deepStrictEqual(t.g().seen[room], ['gem']);
});

test('at clears darkness like go, unless --dark or --keepdark', () => {
  const t = sandbox(); t.ok('new', '1');
  t.ok('at', 'KITCHEN', '--dark'); assert.ok(t.g().blind.includes('KITCHEN'));
  t.ok('at', 'KITCHEN', '--keepdark'); assert.ok(t.g().blind.includes('KITCHEN'));
  t.ok('at', 'KITCHEN'); assert.ok(!t.g().blind.includes('KITCHEN'));
});

test('item names resolve from context and stay pinned', () => {
  const t = sandbox(); t.ok('new', '1');
  t.ok('take', 'lamp'); assert.strictEqual(t.g().ids.lamp, 'LAMP');            // over the broken lamp, which only appears mid-game
  assert.match(t.ok('take', 'basket').err, /could be/); assert.ok(!t.g().ids.basket);   // two baskets, nothing nearby decides: asks
  t.ok('lose', 'lamp', 'basket');
  t.ok('at', 'LIVING-ROOM'); t.ok('take', 'lantern'); assert.strictEqual(t.g().ids.lantern, 'LAMP');
  t.ok('at', 'ATTIC'); t.ok('take', 'knife'); assert.strictEqual(t.g().ids.knife, 'KNIFE');
  t.ok('light', 'lantern'); t.ok('save');
  const inv = t.saved().inv['1'], lan = inv.items.find(i => i.n === 'lantern');
  assert.strictEqual(lan.lt, 2); assert.strictEqual(inv.load[0], 15 + 5);
  t.ok('pin', 'lantern', 'BROKEN-LAMP'); assert.strictEqual(t.g().ids.lantern, 'BROKEN-LAMP'); t.bad('pin', 'lantern', 'NOPE');
});

test('revision guard: a stale save cannot overwrite newer state', () => {
  const t = sandbox(); t.ok('new', '1'); const r0 = t.state().rev;
  t.ok('save'); const old = path.join(t.d, 'old.html'); fs.copyFileSync(t.env.ZORK_SAVE, old);
  t.ok('go', 's'); assert.strictEqual(t.state().rev, r0 + 1);
  assert.match(t.ok('check', old).out, /state is newer/);
  t.bad('restore', old); assert.strictEqual(t.g().here, 'SOUTH-OF-HOUSE');
  t.ok('save'); const cur = path.join(t.d, 'cur.html'); fs.copyFileSync(t.env.ZORK_SAVE, cur);
  t.ok('restore', old, '--force'); assert.strictEqual(t.state().rev, r0); assert.strictEqual(t.g().here, 'WEST-OF-HOUSE');
  assert.strictEqual(t.run('check', cur).code, 3); t.ok('restore', cur); assert.strictEqual(t.g().here, 'SOUTH-OF-HOUSE');
  assert.ok(!fs.existsSync(t.env.ZORK_STATE + '.tmp'));
});
