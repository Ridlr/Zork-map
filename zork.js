#!/usr/bin/env node
/* zork.js - state keeper + renderer CLI. Usage: node zork.js <command> [args]  (see README.md) */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = __dirname, Z = require(path.join(DIR, 'zmap.js'));
const ATLAS = JSON.parse(fs.readFileSync(process.env.ZORK_ATLAS || path.join(DIR, 'atlas.json'), 'utf8'));
const SF = process.env.ZORK_STATE || path.join(DIR, 'state.json');
const SAVE = process.env.ZORK_SAVE || path.join(DIR, 'save.html');
const DIRS = {north:'n',south:'s',east:'e',west:'w',northeast:'ne',northwest:'nw',southeast:'se',southwest:'sw',up:'u',down:'d',u:'u',d:'d',n:'n',s:'s',e:'e',w:'w',ne:'ne',nw:'nw',se:'se',sw:'sw',in:'in',out:'out',enter:'in',exit:'out',land:'land'};

const die = m => { console.error('error: ' + m); process.exit(1); };
const load = () => fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : null;
// every save bumps st.rev (also stored in save.html) so a stale copy can't silently replace newer progress; written via a temp file
const save = (st, bump = true) => { if (bump) st.rev = (st.rev || 0) + 1; fs.writeFileSync(SF + '.tmp', JSON.stringify(st, null, 1)); fs.renameSync(SF + '.tmp', SF); };
const blank = (g) => ({here: ATLAS[g].start, visited: [ATLAS[g].start], blind: [], seen: {}, exam: [], found: [], trav: [], inv: [], ids: {}, lit: [], tr: [], score: 0, moves: 0, log: []});
const cur = st => st.games[st.game];
const atlas = st => ATLAS[st.game];
const canon = (st, id) => { const a = atlas(st); id = String(id).toUpperCase(); id = (a.alias || {})[id] || id; if (!a.rooms[id]) die('unknown room ' + id + ' (try: node zork.js rooms <text>)'); return id; };
const uniq = a => [...new Set(a)];
const int = (v, what) => /^\d+$/.test(String(v)) ? +v : die(`${what} must be a whole number, got ${v}`);
// a leading ROOM argument (id or alias); an unknown id-like word is an error, anything else is an item name
const roomArg = (st, w) => { const a = atlas(st), u = String(w).toUpperCase(); if (a.rooms[u] || (a.alias || {})[u]) return canon(st, u); if (/^[A-Z0-9]+(-[A-Z0-9]+)+$/.test(w)) die('unknown room ' + w); return null; };

// spoiler-safe atlas: visited rooms only; unvisited targets become "?"
function viewAtlas(gk, gs) {
  const a = ATLAS[gk], vis = new Set(gs.visited), found = new Set(gs.found), rooms = {}, unk = {};
  for (const id of vis) {
    const r = a.rooms[id]; if (!r) continue;
    const o = Object.assign({}, r), x = {};
    for (const [d, v] of Object.entries(r.x || {})) {
      const [to, k = ''] = v.split('|');
      if (k.endsWith('!') && !found.has(id + ':' + d)) continue;
      const side = !vis.has(to) && !/^(n|s|e|w|ne|nw|se|sw|u|d)$/.test(d) && a.rooms[to] && a.rooms[to].s === r.s ? Z.dirToward(Z.geom(id, r), Z.geom(to, a.rooms[to])) : '';
      if (!vis.has(to) && !(to in unk)) unk[to] = '?' + Object.keys(unk).length.toString(36);   // same hidden target, same token: n/ne dedupe like the chat map
      x[d] = (vis.has(to) ? to : unk[to]) + (k || side ? '|' + k : '') + (side ? '|' + side : '');
    }
    o.x = x; rooms[id] = o;
  }
  const structs = {};
  for (const [k, s] of Object.entries(a.structs || {})) if (s.show.some(r => vis.has(r))) structs[k] = s;
  return {game: gk, title: a.title, max: a.max, sheets: a.sheets, rooms, structs};
}
function stats(st, panel) {
  const g = cur(st), a = atlas(st);
  const inv = g.inv.length ? g.inv.join(', ') : 'nothing';
  return `Score ${g.score}/${a.max} · Moves ${g.moves}` + (panel ? '' : ` · ${inv}`);
}
// items of the active game (items.json: name, words, size, light, starting room); unknown names weigh 5
let ITEMS;
const items = gk => (ITEMS = ITEMS || (fs.existsSync(path.join(DIR, 'items.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'items.json'), 'utf8')) : {load: 100, games: {}})).games[gk] || {};
function itemMatches(gk, name) {      // best-scoring item ids for a typed name (exact name or id beats word matches)
  const I = items(gk), n = String(name).toLowerCase(), q = n.split(/[\s-]+/).filter(Boolean); let best = [], sc = -1;
  for (const [id, it] of Object.entries(I)) {
    const dn = it.n.toLowerCase(), dw = dn.split(/[\s-]+/), w = new Set([...it.w, ...dw]);
    const s = dn === n || id.toLowerCase() === n ? 1e6 : q.length && q.every(x => w.has(x)) ? q.length * 10 - dw.length : -1;
    if (s < 0) continue; if (s > sc) { best = [id]; sc = s; } else if (s === sc) best.push(id);
  }
  return best;
}
// name -> {id, it} | {amb: [ids]} | null. A pinned name (g.ids) wins; ties go to context: not already carried under
// another name, then starting room here > visited > anywhere > none (items created mid-game, like a broken lamp)
function resolveItem(gk, g, name) {
  const I = items(gk), pin = (g.ids || {})[name];
  if (pin && I[pin]) return {id: pin, it: I[pin]};
  const c = itemMatches(gk, name); if (c.length < 2) return c.length ? {id: c[0], it: I[c[0]]} : null;
  const vis = new Set(g.visited || []), held = new Set(Object.entries(g.ids || {}).filter(([n]) => n !== name && (g.inv || []).includes(n)).map(([, id]) => id));
  const ctx = id => (held.has(id) ? -10 : 0) + (I[id].loc === g.here ? 3 : vis.has(I[id].loc) ? 2 : I[id].loc ? 1 : 0);
  const top = Math.max(...c.map(ctx)), r = c.filter(id => ctx(id) === top);
  return r.length === 1 ? {id: r[0], it: I[r[0]]} : {amb: r};
}
function pin(gk, g, name, quiet) {    // resolve once and remember, so later context can't change what a name means
  const r = resolveItem(gk, g, name);
  if (r && r.id) { g.ids = Object.assign(g.ids || {}, {[name]: r.id}); if (!quiet) console.log(`${name} = ${r.it.n} (${r.id}, weight ${r.it.sz}${r.it.lt ? ', light source' : ''})`); }
  else if (r) console.error(`note: "${name}" could be ${r.amb.map(id => `${items(gk)[id].n} (${id})`).join(', ')}; pick one: node zork.js pin "${name}" ID`);
  else if (!quiet) console.error(`note: "${name}" is not a takeable item in this game; weight 5`);
}
function invData(gk, g) {
  const lit = new Set(g.lit || []), tr = new Set(g.tr || []); let w = 0;
  const items = g.inv.map(n => { const r = resolveItem(gk, g, n), it = r && r.it; w += it ? it.sz : 5; const src = it ? it.lt : /lantern|lamp|torch|candle/i.test(n);
    return {n, lt: lit.has(n) ? 2 : src ? 1 : 0, tr: tr.has(n) ? 1 : 0}; });
  return {items, load: [w, (ITEMS && ITEMS.load) || 100]};
}
// CDN loader is used when cdn.json matches the local zmap.js + atlas.json; otherwise inline SVG
function cdn() {
  const f = path.join(DIR, 'cdn.json');
  if (opts.inline || process.env.ZORK_ATLAS || !fs.existsSync(f)) return null;
  const c = JSON.parse(fs.readFileSync(f, 'utf8'));
  const h = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(DIR, 'zmap.js'))).update(fs.readFileSync(path.join(DIR, 'atlas.json'))).digest('hex').slice(0, 12);
  if (h !== c.src) { console.error(`note: local renderer (${h}) differs from pinned CDN build (${c.src}); using inline SVG`); return null; }
  return c.url;
}
function encode(st, zoom, sheet) {     // compact state for dist/zw.js (2-char base36 room indexes)
  const g = cur(st), a = atlas(st), keys = Object.keys(a.rooms), ix = {};
  keys.forEach((k, i) => ix[k] = i.toString(36).padStart(2, '0'));
  const rd = x => { const [r, d] = x.split(':'); return ix[r] + d; };
  const o = {g: st.game, h: ix[g.here], v: g.visited.map(r => ix[r]).join('')};
  if (g.blind.length) o.b = g.blind.map(r => ix[r]).join('');
  if (g.found.length) o.f = g.found.map(rd);
  const t = uniq(g.trav.map(x => x.split('>')[0]).filter(x => a.rooms[x.split(':')[0]].mz)); if (t.length) o.t = t.map(rd);
  const s = Object.entries(g.seen).filter(([, v]) => v.length); if (s.length) o.s = Object.fromEntries(s.map(([r, v]) => [ix[r], v.join('|')]));
  const ex = new Set(g.exam || []), e = uniq(s.flatMap(([, v]) => v)).filter(i => ex.has(i)); if (g.exam) o.e = e.join('|');
  if (Z.lightOn(g)) o.L = 1;
  if (zoom && zoom !== 'player') o.z = zoom;
  if (sheet) o.sh = sheet;
  return o;
}
// show: {map, inv}. CDN mode prints placeholders + a loader; otherwise inline SVGs
function widget(st, zoom, sheet, show) {
  const g = cur(st), url = cdn(), sv = [];
  const r = show.map && Z.render(atlas(st), g, {zoom: zoom || 'player', sheet});
  const lg = r && Z.renderLegend(r.legend);
  const iv = show.inv && invData(st.game, g), ri = iv && Z.renderInv(iv);
  const br = st.branch ? ' · <span style="color:var(--text-warning)">fracture</span>' : '';
  const foot = `<div style="font:12px/1.4 Georgia,serif;color:var(--text-secondary);text-align:center;margin-top:6px">${esc(stats(st, show.inv)).replace(/·/g, '&#183;')}${br}</div>`;
  const gap = show.map && show.inv ? 'margin-top:8px;' : '';
  if (!url) return `<div style="max-width:440px;margin:0 auto">${r ? r.svg + lg.svg : ''}${ri ? `<div style="${gap}">${ri.svg}</div>` : ''}${foot}</div>`;
  const id = 'z' + Math.random().toString(36).slice(2, 6), o = show.map ? encode(st, zoom, sheet) : {};
  if (iv) { o.I = iv.items.map(t => t.tr ? [t.n, t.lt, 1] : t.lt ? [t.n, t.lt] : t.n); o.w = iv.load; }
  if (r) sv.push(`<div id="${id}" style="aspect-ratio:${r.view[2] * 400}/${Math.round(r.view[3] * 400 + (lg.h ? lg.h + 6 * 400 / 390 : 0) * r.view[2])};color:var(--text-secondary)"></div>`);   // map + legend (6px gap ~ 6 units)
  if (ri) sv.push(`<div id="${id}i" style="${gap}aspect-ratio:400/${ri.h};color:var(--text-secondary)"></div>`);
  return `<div style="max-width:440px;margin:0 auto">${sv.join('')}${foot}</div>` +
    `<script>import("${url}").then(m=>m.default("${id}",${JSON.stringify(o).replace(/</g, '\\u003c')})).catch(()=>{document.getElementById("${id}${r ? '' : 'i'}").textContent="Map could not load"})</script>`;
}
// tiny markdown (## heading, - bullet, paragraph, **bold**, `code`) for philosophy.md
function md(t) {
  const e = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
  let h = '', ul = false;
  for (const l of t.split('\n')) {
    const x = l.trim();
    if (ul && !x.startsWith('- ')) { h += '</ul>'; ul = false; }
    if (!x || x.startsWith('# ')) continue;
    if (x.startsWith('## ')) h += `<h3>${e(x.slice(3))}</h3>`;
    else if (x.startsWith('- ')) { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${e(x.slice(2))}</li>`; }
    else h += `<p>${e(x)}</p>`;
  }
  return h + (ul ? '</ul>' : '');
}
const esc = Z.esc;

function writeSave(st) {
  const tpl = fs.readFileSync(path.join(DIR, 'save_template.html'), 'utf8');
  const games = {};
  for (const gk of Object.keys(st.games)) games[gk] = viewAtlas(gk, st.games[gk]);
  const inv = {}; for (const gk of Object.keys(st.games)) inv[gk] = invData(gk, st.games[gk]);
  const data = JSON.stringify({state: st, atlas: games, inv, saved: new Date().toISOString()}).replace(/</g, '\\u003c');
  const js = fs.readFileSync(path.join(DIR, 'zmap.js'), 'utf8');
  const pf = path.join(DIR, 'philosophy.md'), rules = fs.existsSync(pf) ? md(fs.readFileSync(pf, 'utf8')) : '';
  const html = tpl.replace('/*RULES*/', () => rules).replace('/*ZMAP*/', () => js).replace('"__STATE__"', () => data);
  fs.writeFileSync(SAVE, html);
  return SAVE;
}

// ---------------------------------------------------------------- commands
const [cmd, ...args] = process.argv.slice(2);
const FLAGS = new Set(['inv', 'inline', 'dark', 'keepdark', 'reset', 'force']), VALS = new Set(['sheet', 'moves', 'score', 'game']);
const opts = {}; const pos = [];
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) { pos.push(args[i]); continue; }
  const [k, v] = args[i].slice(2).split(/=(.*)/s);
  if (FLAGS.has(k)) opts[k] = true;
  else if (VALS.has(k)) opts[k] = v !== undefined ? v : args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[++i] : die(`--${k} needs a value`);
  else die('unknown option --' + k);
}
let st = load();
const need = () => { if (!st) die('no state yet: node zork.js new 1'); return st; };
const touch = () => { const g = cur(st); if (opts.moves !== undefined) g.moves = int(opts.moves, '--moves'); if (opts.score !== undefined) g.score = int(opts.score, '--score'); };
const items1 = () => pos.length ? pos : die(cmd + ' needs at least one item');
const darkness = (g, room) => { if (opts.dark) g.blind = uniq([...g.blind, room]); else if (!opts.keepdark) g.blind = g.blind.filter(r => r !== room); };

switch (cmd) {
  case 'new': {           // new <game>  (keeps other games, achievements)
    const gk = String(pos[0] || '1'); if (!ATLAS[gk]) die('game must be 1, 2 or 3');
    if (!st || opts.reset) st = {v: 1, game: gk, games: {}, achievements: [], branch: null};
    st.game = gk; st.games[gk] = blank(gk); touch(); save(st); console.log('new game', gk, 'at', st.games[gk].here); break;
  }
  case 'game': need(); if (!st.games[pos[0]]) die('no such game in save'); st.game = String(pos[0]); save(st); break;
  case 'go': {            // go <dir> [ROOM]   ROOM needed when the exit is special
    need(); const g = cur(st), a = atlas(st), dir = DIRS[String(pos[0]).toLowerCase()] || die('bad direction ' + pos[0]);
    let to = pos[1] ? canon(st, pos[1]) : null;
    const ex = (a.rooms[g.here].x || {})[dir];
    if (!to) { if (!ex) die(`no mapped exit ${dir} from ${g.here}; pass the room: go ${dir} ROOM`); to = ex.split('|')[0]; }
    g.trav = uniq([...g.trav, `${g.here}:${dir}>${to}`]);
    if (ex && ex.split('|')[1] && ex.split('|')[1].endsWith('!')) g.found = uniq([...g.found, `${g.here}:${dir}`]);
    g.here = to; g.visited = uniq([...g.visited, to]);
    darkness(g, to); touch(); save(st); console.log(g.here, '-', a.rooms[g.here].n); break;
  }
  case 'at': { need(); const g = cur(st); g.here = canon(st, pos[0] || die('at ROOM')); g.visited = uniq([...g.visited, g.here]); darkness(g, g.here); touch(); save(st); break; }
  case 'dark': { need(); const g = cur(st); g.blind = uniq([...g.blind, g.here]); save(st); break; }        // here seen only in darkness
  case 'lit': { need(); const g = cur(st); g.blind = g.blind.filter(r => r !== g.here); save(st); break; }    // here now seen with light
  case 'see': case 'unsee': {   // see [ROOM] items  |  unsee [ROOM] items
    need(); const g = cur(st), room = pos.length > 1 && roomArg(st, pos[0]) ? canon(st, pos.shift()) : g.here, its = items1();
    g.seen[room] = cmd === 'see' ? uniq([...(g.seen[room] || []), ...its]) : (g.seen[room] || []).filter(i => !its.includes(i));
    if (!g.seen[room].length) delete g.seen[room]; save(st); break;
  }
  case 'exam': { need(); const g = cur(st); g.exam = uniq([...(g.exam || []), ...items1()]); save(st); break; }  // examined/opened/used: drops the ? badge
  case 'take': {          // from this room's seen list; the name is matched to a game item once, from context
    need(); const g = cur(st), its = items1(); g.exam = uniq([...(g.exam || []), ...its]);
    for (const it of its) { if (g.seen[g.here]) { g.seen[g.here] = g.seen[g.here].filter(i => i !== it); if (!g.seen[g.here].length) delete g.seen[g.here]; } if (!g.inv.includes(it)) pin(st.game, g, it); g.inv = uniq([...g.inv, it]); }
    touch(); save(st); break;
  }
  case 'drop': case 'lose': {    // lose: gone (eaten, stolen...)
    need(); const g = cur(st), its = items1();
    for (const it of its) if (!g.inv.includes(it)) die(`not carrying "${it}" (carrying: ${g.inv.join(', ') || 'nothing'})` + (cmd === 'drop' ? '; to place an item use see' : ''));
    g.inv = g.inv.filter(i => !its.includes(i)); if (cmd === 'drop') g.seen[g.here] = uniq([...(g.seen[g.here] || []), ...its]);
    touch(); save(st); break;
  }
  case 'pin': {           // pin [name [ID]]: show or fix which game item a carried name means
    need(); const g = cur(st), I = items(st.game);
    if (pos[1]) { const id = String(pos[1]).toUpperCase(); if (!I[id]) die(`no item ${id}; candidates: ${itemMatches(st.game, pos[0]).join(', ') || 'none'}`); g.ids = Object.assign(g.ids || {}, {[pos[0]]: id}); console.log(`${pos[0]} = ${I[id].n} (${id})`); }
    else for (const n of pos.length ? pos : g.inv) { if (g.ids && g.ids[n]) delete g.ids[n]; pin(st.game, g, n); }
    save(st); break;
  }
  case 'found': {         // found <dir> | found ROOM:dir  - reveal a secret exit (and its way back)
    need(); const g = cur(st), a = atlas(st);
    for (const p of pos) {
      let [room, dir] = p.includes(':') ? p.split(':') : [g.here, p];
      room = canon(st, room); dir = DIRS[String(dir).toLowerCase()] || die('bad direction ' + dir);
      const ex = (a.rooms[room].x || {})[dir]; if (!ex) die(`no exit ${dir} from ${room}`);
      g.found = uniq([...g.found, `${room}:${dir}`]);
      const to = ex.split('|')[0], back = a.rooms[to] && Object.entries(a.rooms[to].x || {}).find(([, v]) => v.split('|')[0] === room);
      if (back) g.found = uniq([...g.found, `${to}:${back[0]}`]);
    }
    save(st); break;
  }
  case 'score': need(); cur(st).score = int(pos[0], 'score'); save(st); break;
  case 'moves': need(); cur(st).moves = int(pos[0], 'moves'); save(st); break;
  case 'log': { need(); const g = cur(st); g.log.push({m: g.moves, r: g.here, t: pos.join(' ') || die('log "text"')}); touch(); save(st); break; }
  case 'ach': { need(); const g = cur(st); st.achievements.push({title: pos[0] || die('ach "Title" ["desc"]'), desc: pos[1] || '', move: g.moves, game: st.game}); save(st); break; }
  case 'branch': {        // branch start "Title"  |  branch rewind "what happened"
    need();
    if (pos[0] === 'start') { if (st.branch) die('branch already active'); st.branch = {game: st.game, title: pos[1] || 'Fracture', saved: JSON.parse(JSON.stringify(cur(st)))}; }
    else if (pos[0] === 'rewind') {
      if (!st.branch) die('no active branch');
      const b = st.branch, moves = cur(st).moves;
      st.games[b.game] = b.saved; st.game = b.game;
      st.achievements.push({title: b.title, desc: pos[1] || '', move: b.saved.moves, game: b.game, fracture: true, branchMoves: moves - b.saved.moves});
      st.branch = null;
    } else die('branch start|rewind');
    save(st); break;
  }
  case 'roll': {          // roll d20 | 2d6+1 | 1-100 ["why"]  - crypto RNG, logged in the save
    need(); const spec = String(pos[0] || 'd20').toLowerCase().replace(/\s/g, ''); let m, dice = null, total;
    if ((m = spec.match(/^(\d*)d(\d+)([+-]\d+)?$/))) {
      const n = +(m[1] || 1), sides = +m[2]; if (n < 1 || n > 100 || sides < 2) die('bad dice ' + spec);
      dice = Array.from({length: n}, () => require('crypto').randomInt(1, sides + 1)); total = dice.reduce((a, b) => a + b, 0) + +(m[3] || 0);
    } else if ((m = spec.match(/^(\d+)-(\d+)$/)) && +m[2] > +m[1]) total = require('crypto').randomInt(+m[1], +m[2] + 1);
    else die('roll d20 | 2d6+1 | 1-100 ["why"]');
    const g = cur(st), r = {m: g.moves, g: st.game, d: spec, r: total};
    if (dice && dice.length > 1) r.e = dice; if (pos[1]) r.w = pos.slice(1).join(' '); if (st.branch) r.b = 1;
    (st.rolls = st.rolls || []).push(r); if (st.rolls.length > 500) st.rolls.splice(0, st.rolls.length - 500);
    save(st); console.log(total + (r.e ? ` (${r.e.join('+')}${m[3] || ''})` : '')); break;
  }
  case 'restore': {       // restore <save.html>  - the save file is the source of truth
    const h = fs.readFileSync(pos[0] || die('restore <save.html>'), 'utf8'), m = h.match(/<script type="application\/json" id="zsave">([\s\S]*?)<\/script>/);
    if (!m) die('no save data in ' + pos[0]);
    const d = JSON.parse(m[1]), sr = d.state.rev || 0, cr = st ? st.rev || 0 : 0;
    if (cr > sr && !opts.force) die(`state.json (rev ${cr}) is newer than this save (rev ${sr}); not restoring. --force to go back anyway`);
    save(d.state, false); console.log('restored rev', sr, d.saved, 'game', d.state.game, 'at', d.state.games[d.state.game].here); break;
  }
  case 'check': {         // check <save.html>: compare its revision with state.json before playing on
    const h = fs.readFileSync(pos[0] || die('check <save.html>'), 'utf8'), m = h.match(/<script type="application\/json" id="zsave">([\s\S]*?)<\/script>/);
    if (!m) die('no save data in ' + pos[0]);
    const sr = JSON.parse(m[1]).state.rev || 0, cr = st ? st.rev || 0 : 0;
    console.log(`state rev ${cr}, save rev ${sr}: ` + (cr === sr ? 'same' : cr > sr ? 'state is newer (save + republish)' : 'save is newer (restore it first)'));
    if (sr > cr) process.exitCode = 3; break;
  }
  case 'widget': { need(); process.stdout.write(widget(st, pos[0], opts.sheet, {map: true, inv: !!opts.inv})); break; }  // --inv adds the inventory panel
  case 'inv': { need(); process.stdout.write(widget(st, null, null, {inv: true})); break; }
  case 'light': {         // light <item> [on|off]
    need(); const g = cur(st), it = pos[0] || die('light <item> [on|off]'), on = pos[1] === undefined || pos[1] === 'on' || (pos[1] === 'off' ? false : die('light <item> [on|off]'));
    if (!g.inv.includes(it)) console.error(`note: not carrying "${it}"; the map glow only shows for carried lights`);
    g.lit = (g.lit || []).filter(i => i !== it); if (on) g.lit.push(it); save(st); break;
  }
  case 'treasure': { need(); const g = cur(st); g.tr = uniq([...(g.tr || []), ...items1()]); save(st); break; }  // only once the game has revealed its value
  case 'svg': { need(); process.stdout.write(Z.render(atlas(st), cur(st), {zoom: pos[0] || 'player', sheet: opts.sheet}).svg); break; }
  case 'save': { need(); console.log(writeSave(st)); break; }
  case 'rooms': {         // rooms [text]  - find room ids
    const gk = opts.game || (st && st.game) || '1', q = (pos.join(' ') || '').toLowerCase();
    for (const [id, r] of Object.entries(ATLAS[gk].rooms)) if (!q || id.toLowerCase().includes(q) || r.n.toLowerCase().includes(q)) console.log(id.padEnd(22), r.n, r.dk ? '(dark)' : '');
    break;
  }
  case 'show': {          // compact status + mapped exits from here (coordinator only: shows targets)
    need(); const g = cur(st), r = atlas(st).rooms[g.here];
    console.log(`${st.game}:${g.here} "${r.n}"${r.dk ? ' dark' : ''} | ${stats(st)}${st.branch ? ' | BRANCH ' + st.branch.title : ''}`);
    console.log('exits:', Object.entries(r.x || {}).map(([d, v]) => `${d}>${v}`).join('  '));
    if (g.seen[g.here]) console.log('seen here:', g.seen[g.here].join(', '));
    break;
  }
  case undefined: case 'help':
    console.log(fs.readFileSync(path.join(DIR, 'README.md'), 'utf8').split('## Commands')[1] || 'see README.md'); break;
  default: die(`unknown command "${cmd}" (node zork.js help)`);
}
