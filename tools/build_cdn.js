#!/usr/bin/env node
/* build_cdn.js - bundle zmap.js + atlas.json into dist/zw.js (ES module served by jsDelivr). Prints the source hash for cdn.json.
   --check: exit 1 if dist/zw.js is stale. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
function build() {
const zmap = fs.readFileSync(path.join(ROOT, 'zmap.js'), 'utf8'), atlas = fs.readFileSync(path.join(ROOT, 'atlas.json'), 'utf8');
const src = crypto.createHash('sha1').update(zmap).update(atlas).digest('hex').slice(0, 12);
const FONT = 'https://cdn.jsdelivr.net/npm/@fontsource/im-fell-english@5.3.1/files/im-fell-english-latin-400-';
const out = `/* zw.js - Zork map widget. Built from zmap.js + atlas.json (src ${src}). */
const module = {exports: {}};
${zmap}
const Z = module.exports, A = ${atlas.trim()};
const K = {}; for (const g in A) K[g] = Object.keys(A[g].rooms);
let font;
function loadFont() {
  if (font || typeof FontFace === 'undefined') return;
  font = ['normal', 'italic'].map(s => { const f = new FontFace('IM Fell English', 'url(${FONT}' + s + '.woff2)', {style: s}); document.fonts.add(f); return f.load().catch(() => {}); });
}
// s: {g, h, v, b?, f?, t?, s?, e?, L?: light on, z?, sh?, I?: inventory [name | [name, lit, treasure]], w?: [load, max]}  rooms are 2-char base36 indexes into K[g]
export function decode(s) {
  const k = K[s.g], r = c => k[parseInt(c, 36)], list = x => (x || '').match(/../g) || [];
  const rd = x => r(x.slice(0, 2)) + ':' + x.slice(2);
  return {here: r(s.h), visited: list(s.v).map(r), blind: list(s.b).map(r), found: (s.f || []).map(rd), trav: (s.t || []).map(x => rd(x) + '>'),
    seen: Object.fromEntries(Object.entries(s.s || {}).map(([i, v]) => [r(i), v.split('|')])),
    exam: s.e === undefined ? undefined : s.e.split('|').filter(Boolean), light: !!s.L};
}
export const src = '${src}';
export default function (id, s) {
  loadFont();
  if (s.h !== undefined) { const r = Z.render(A[s.g], decode(s), {zoom: s.z || 'player', sheet: s.sh, idp: id + 'm'}); document.getElementById(id).innerHTML = r.svg + Z.renderLegend(r.legend, {idp: id + 'l'}).svg; }
  if (s.I) document.getElementById(id + 'i').innerHTML = Z.renderInv({items: s.I.map(t => typeof t === 'string' ? {n: t} : {n: t[0], lt: t[1], tr: t[2]}), load: s.w}, {idp: id + 'n'}).svg;
}
`;
return {out, src};
}
module.exports = {build};
if (require.main === module) {
  const {out, src} = build(), f = path.join(ROOT, 'dist', 'zw.js');
  if (process.argv.includes('--check')) { const ok = fs.existsSync(f) && fs.readFileSync(f, 'utf8') === out; console.log(ok ? 'dist/zw.js is current (' + src + ')' : 'dist/zw.js is STALE: run node tools/build_cdn.js'); process.exit(ok ? 0 : 1); }
  fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, out); console.log(src);
}
