/* zw.js - Zork map widget. Built from zmap.js + atlas.json (src 614f2ab8b847). */
const module = {exports: {}};
/* zmap.js - Zork map renderer. Pure function: render(atlas, state, opts) -> SVG string. Runs in Node and browsers. */
(function (root) {
'use strict';
const C = 100;                       // grid cell in map units
const INK = '#2b2118', GOLD = '#d9a536', PARCH = '#e6d6b0';
const DV = {n:[0,-1],s:[0,1],e:[1,0],w:[-1,0],ne:[.7071,-.7071],nw:[-.7071,-.7071],se:[.7071,.7071],sw:[-.7071,.7071]};
const OPP = {n:'s',s:'n',e:'w',w:'e',ne:'sw',sw:'ne',nw:'se',se:'nw',u:'d',d:'u',in:'out',out:'in'};
const ORDER = ['n','s','e','w','ne','nw','se','sw','u','d','in','out','land'];

// ---------- terrain styles ----------
// fam: dun (walled), open (outdoor ground), water, air, house (interior of a structure)
// fl: floor pattern key, wl: wall pattern key, sh: default shape
const T = {
  stone:  {fam:'dun', fl:'flag',   wl:'stone',  sh:'rect'},
  hall:   {fam:'dun', fl:'flag',   wl:'stone',  sh:'rect'},
  cave:   {fam:'dun', fl:'stip',   wl:'rock',   sh:'cave'},
  maze:   {fam:'dun', fl:'stip',   wl:'rock',   sh:'cave', small:1},
  mine:   {fam:'dun', fl:'dirt',   wl:'rock',   sh:'cave', deco:'timber'},
  coal:   {fam:'dun', fl:'coal',   wl:'rock',   sh:'cave'},
  temple: {fam:'dun', fl:'marble', wl:'marblew',sh:'rect', deco:'columns'},
  vault:  {fam:'dun', fl:'marble', wl:'marblew',sh:'rect'},
  dam:    {fam:'dun', fl:'conc',   wl:'concw',  sh:'rect', deco:'bolts'},
  lava:   {fam:'dun', fl:'basalt', wl:'basaltw',sh:'cave', deco:'lava'},
  ice:    {fam:'dun', fl:'ice',    wl:'icew',   sh:'cave', deco:'cracks'},
  magic:  {fam:'dun', fl:'arcane', wl:'stone',  sh:'oct',  deco:'runes'},
  puzzle: {fam:'dun', fl:'sand',   wl:'sandw',  sh:'rect'},
  crystal:{fam:'dun', fl:'stip',   wl:'rock',   sh:'cave', deco:'crystals'},
  mist:   {fam:'dun', fl:'flag',   wl:'stone',  sh:'round', deco:'mist'},
  wood:   {fam:'dun', fl:'plank',  wl:'woodw',  sh:'rect'},
  forest: {fam:'open', fl:'grass', deco:'trees'},
  clearing:{fam:'open', fl:'grass', deco:'trees', clear:40},
  shore:  {fam:'dun', fl:'sandy',  wl:'rock',   sh:'cave'},
  grass:  {fam:'open', fl:'grass', deco:'tufts'},
  garden: {fam:'open', fl:'grass', deco:'hedges'},
  canyon: {fam:'open', fl:'rocky', deco:'rocks'},
  beach:  {fam:'open', fl:'sandy', deco:'dots'},
  barren: {fam:'open', fl:'rocky', deco:'rocks'},
  shadow: {fam:'open', fl:'gloom', deco:'mist'},
  river:  {fam:'water', fl:'water'},
  lake:   {fam:'water', fl:'deep'},
  air:    {fam:'air'},
  house:  {fam:'house', fl:'plank'}
};

// pattern factories: return <pattern> markup for an id
function P(id, w, h, body, extra) { return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${extra||''}>${body}</pattern>`; }
const PAT = {
  flag:  id => P(id,40,40,`<rect width="40" height="40" fill="#b3a17c" opacity=".55"/><rect width="20" height="20" fill="#000" opacity=".05"/><rect x="20" y="20" width="20" height="20" fill="#000" opacity=".03"/><path d="M0 .5H40M0 20.5H40M.5 0V40M20.5 0V40" stroke="${INK}" stroke-width=".7" opacity=".38"/><path d="M27 6l4 5-2 4" fill="none" stroke="${INK}" stroke-width=".5" opacity=".35"/>`),
  stip:  id => P(id,40,40,`<rect width="40" height="40" fill="#b09a70" opacity=".5"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="${INK}" stroke-width=".6" opacity=".22"/><g fill="${INK}" opacity=".45"><circle cx="5" cy="7" r=".8"/><circle cx="14" cy="31" r=".7"/><circle cx="29" cy="12" r=".9"/><circle cx="34" cy="27" r=".6"/><circle cx="23" cy="36" r=".7"/><circle cx="9" cy="19" r=".5"/></g>`),
  dirt:  id => P(id,40,40,`<rect width="40" height="40" fill="#9c8058" opacity=".6"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="${INK}" stroke-width=".6" opacity=".25"/><g fill="${INK}" opacity=".4"><circle cx="6" cy="9" r="1"/><circle cx="27" cy="31" r=".8"/><circle cx="31" cy="8" r=".7"/></g>`),
  coal:  id => P(id,40,40,`<rect width="40" height="40" fill="#5b544c"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="#111" stroke-width=".6" opacity=".4"/><g fill="#111" opacity=".7"><circle cx="6" cy="9" r="1.4"/><circle cx="27" cy="31" r="1.1"/><circle cx="31" cy="8" r=".9"/><circle cx="15" cy="25" r="1.2"/></g>`),
  marble:id => P(id,40,40,`<rect width="40" height="40" fill="#e9e2d0"/><rect width="20" height="20" fill="#bfb49c"/><rect x="20" y="20" width="20" height="20" fill="#bfb49c"/><path d="M3 4q6 5 12 2M24 26q5 6 13 3" fill="none" stroke="#8d846f" stroke-width=".6"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="${INK}" stroke-width=".6" opacity=".35"/>`),
  conc:  id => P(id,40,40,`<rect width="40" height="40" fill="#b8b4aa"/><path d="M0 .5H40M.5 0V40" stroke="${INK}" stroke-width="1" opacity=".45"/><path d="M0 20.5H40M20.5 0V40" stroke="${INK}" stroke-width=".5" opacity=".25"/><circle cx="4" cy="4" r="1" fill="${INK}" opacity=".5"/>`),
  basalt:id => P(id,40,40,`<rect width="40" height="40" fill="#4d423b"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="#111" stroke-width=".6" opacity=".4"/><path d="M4 30l7-4 3 5 8-3M26 6l5 6 7-1" fill="none" stroke="#e0662b" stroke-width="1" opacity=".8"/>`),
  ice:   id => P(id,40,40,`<rect width="40" height="40" fill="#dde8ea"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="#4d6a74" stroke-width=".6" opacity=".35"/><path d="M5 12l9 5 4 9M27 4l-3 9 9 6" fill="none" stroke="#7e9ba3" stroke-width=".7"/>`),
  arcane:id => P(id,40,40,`<rect width="40" height="40" fill="#bfb1c6"/><rect width="20" height="20" fill="#a998b3"/><rect x="20" y="20" width="20" height="20" fill="#a998b3"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="${INK}" stroke-width=".6" opacity=".4"/>`),
  sand:  id => P(id,40,40,`<rect width="40" height="40" fill="#d8c28f"/><path d="M0 .5H40M.5 0V40M0 20.5H40M20.5 0V40" stroke="#6b5530" stroke-width="1.2" opacity=".55"/><path d="M3 3h14v14H3z" fill="none" stroke="#fff" stroke-width=".6" opacity=".35"/>`),
  plank: id => P(id,60,12,`<rect width="60" height="12" fill="#a8835a"/><path d="M0 .5H60M0 6.5H60M20 0V6M50 6V12" stroke="#4e3520" stroke-width=".8" opacity=".8"/><path d="M5 3h8M33 9h9" stroke="#4e3520" stroke-width=".5" opacity=".4"/>`),
  grass: id => P(id,46,46,`<rect width="46" height="46" fill="#76824a" opacity=".62"/><circle cx="34" cy="20" r="9" fill="#5d6a38" opacity=".25"/><path d="M6 12l1.5-5 1.5 5M30 34l1.5-5 1.5 5M33 9l1-4 1 4M12 38l1-4 1 4" fill="none" stroke="#3f4a22" stroke-width=".8" opacity=".7"/>`),
  rocky: id => P(id,46,46,`<rect width="46" height="46" fill="#ad9670" opacity=".55"/><g fill="none" stroke="${INK}" stroke-width=".7" opacity=".5"><path d="M6 10l4-3 4 2 0 4-5 1z"/><path d="M30 30l3-2 3 2-1 3-4 0z"/></g>`),
  sandy: id => P(id,30,30,`<rect width="30" height="30" fill="#dcc78f" opacity=".7"/><g fill="#7a6438" opacity=".5"><circle cx="4" cy="6" r=".7"/><circle cx="18" cy="13" r=".6"/><circle cx="25" cy="26" r=".7"/><circle cx="9" cy="22" r=".5"/></g>`),
  gloom: id => P(id,46,46,`<rect width="46" height="46" fill="#6f6c68" opacity=".6"/><path d="M4 14q8-6 16 0t16 0M10 36q8-6 16 0" fill="none" stroke="#e8e2d6" stroke-width=".8" opacity=".35"/>`),
  water: id => P(id,40,26,`<rect width="40" height="26" fill="#5f838a"/><path d="M3 8q4-3 8 0t8 0M22 20q4-3 8 0t8 0" fill="none" stroke="#d8e6e4" stroke-width=".9" opacity=".55"/>`),
  deep:  id => P(id,40,26,`<rect width="40" height="26" fill="#3f6470"/><path d="M3 8q4-3 8 0t8 0M22 20q4-3 8 0t8 0" fill="none" stroke="#c8dcdc" stroke-width=".9" opacity=".45"/>`),
  // walls
  stone: id => P(id,30,20,`<rect width="30" height="20" fill="#8e877a"/><path d="M0 .5H30M0 10.5H30M10 0V10M25 10V20" stroke="#3d372f" stroke-width="1.2"/><path d="M1 2h8M12 12h12" stroke="#c9c2b2" stroke-width=".8" opacity=".6"/>`),
  rock:  id => P(id,36,36,`<rect width="36" height="36" fill="#756d61"/><path d="M0 9l9-3 7 5 9-4 11 3M4 22l8 4 9-3 6 5 9-2M12 0l-3 6M27 11l3 11M18 26l-2 10" fill="none" stroke="#2f2a24" stroke-width="1"/>`),
  marblew:id=> P(id,30,20,`<rect width="30" height="20" fill="#d4ccbb"/><path d="M0 .5H30M0 10.5H30M10 0V10M25 10V20" stroke="#6d6556" stroke-width="1"/>`),
  concw: id => P(id,30,30,`<rect width="30" height="30" fill="#8d8a83"/><path d="M0 .5H30M.5 0V30" stroke="#3b3934" stroke-width="1"/>`),
  basaltw:id=> P(id,30,20,`<rect width="30" height="20" fill="#3a312c"/><path d="M0 .5H30M0 10.5H30M10 0V10M25 10V20" stroke="#120e0c" stroke-width="1.2"/>`),
  icew:  id => P(id,30,20,`<rect width="30" height="20" fill="#aac0c6"/><path d="M0 .5H30M0 10.5H30M10 0V10M25 10V20" stroke="#4d6a74" stroke-width="1"/>`),
  sandw: id => P(id,30,20,`<rect width="30" height="20" fill="#b39a64"/><path d="M0 .5H30M0 10.5H30M10 0V10M25 10V20" stroke="#4f3e1e" stroke-width="1.1"/>`),
  woodw: id => P(id,24,24,`<rect width="24" height="24" fill="#7a5634"/><path d="M0 6H24M0 14H24M0 21H24" stroke="#3a2614" stroke-width=".8"/>`),
  white: id => P(id,24,8,`<rect width="24" height="8" fill="#efe9dc"/><path d="M0 .5H24M0 4.5H24" stroke="#9c9483" stroke-width=".7"/>`),
  hatch: id => P(id,36,36,`<path d="${hatchPath()}" stroke="${INK}" stroke-width="1.05" stroke-linecap="round" opacity=".85"/>`)
};
let _hatch = null;
function hatchPath() {
  if (_hatch) return _hatch;
  const r = rng(11); let d = '';
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++) {
    const cx = gx * 12 + 6 + (r() - .5) * 4, cy = gy * 12 + 6 + (r() - .5) * 4;
    const a = r() * Math.PI, ca = Math.cos(a), sa = Math.sin(a), L = 4 + r() * 2;
    for (let k = -1; k <= 1; k++) {
      const ox = -sa * k * 2.6, oy = ca * k * 2.6;
      d += `M${r0(cx + ox - ca * L)} ${r0(cy + oy - sa * L)}l${r0(ca * L * 2)} ${r0(sa * L * 2)}`;
    }
  }
  return (_hatch = d);
}

// ---------- item icons (20x20, centered) ----------
const ICON = {
  sword:  `<path d="M-1-9h2v11h-2zM-5 2h10v2h-10zM-1 4h2v4h-2z" fill="#c9ccd1" stroke="${INK}" stroke-width=".8"/>`,
  blade:  `<path d="M-6 6l9-11 3 1-9 11z" fill="#c9ccd1" stroke="${INK}" stroke-width=".8"/><path d="M-7 5l2 3" stroke="${INK}" stroke-width="2"/>`,
  lamp:   `<path d="M-5 6h10l-2-8h-6z" fill="#b8892f" stroke="${INK}" stroke-width=".8"/><circle cy="-5" r="3" fill="#ffd66b" stroke="${INK}" stroke-width=".7"/>`,
  key:    `<circle cx="-4" r="3.2" fill="none" stroke="#b8892f" stroke-width="1.8"/><path d="M-1 0h8M5 0v3M3 0v2" stroke="#b8892f" stroke-width="1.8"/>`,
  chest:  `<rect x="-7" y="-4" width="14" height="10" rx="1" fill="#8a5a2b" stroke="${INK}" stroke-width=".9"/><path d="M-7 0h14" stroke="${INK}"/><rect x="-1.5" y="-1" width="3" height="3" fill="${GOLD}"/>`,
  gem:    `<path d="M-6-2l3-4h6l3 4-6 8z" fill="#5fb0a8" stroke="${INK}" stroke-width=".8"/><path d="M-6-2h12M-3-6l3 12 3-12" fill="none" stroke="${INK}" stroke-width=".4"/>`,
  coins:  `<ellipse cx="-2" cy="3" rx="5" ry="2.5" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/><ellipse cx="2" cy="-1" rx="5" ry="2.5" fill="#f0c75a" stroke="${INK}" stroke-width=".8"/>`,
  trinket:`<circle r="5.5" fill="#f0c75a" stroke="${INK}" stroke-width=".9"/><path d="M0-3l1 2h2l-1.6 1.4.6 2.2L0 1.4-2 2.6l.6-2.2L-3-1h2z" fill="${INK}" opacity=".6"/>`,
  book:   `<path d="M-7-5h6l1 1 1-1h6v10h-6l-1 1-1-1h-6z" fill="#e8dcc0" stroke="${INK}" stroke-width=".8"/><path d="M0-4v10" stroke="${INK}" stroke-width=".6"/>`,
  scroll: `<rect x="-6" y="-5" width="12" height="10" fill="#efe3c4" stroke="${INK}" stroke-width=".8"/><path d="M-4-2h8M-4 1h8M-4 3h5" stroke="${INK}" stroke-width=".5"/>`,
  bottle: `<path d="M-1.5-8h3v3l2 3v9h-7v-9l2-3z" fill="#8fb5b0" stroke="${INK}" stroke-width=".8"/>`,
  food:   `<path d="M-7 2a7 4 0 0 0 14 0z" fill="#c69c5a" stroke="${INK}" stroke-width=".8"/><circle cx="-2" cy="-1" r="2.5" fill="#b6452c" stroke="${INK}" stroke-width=".6"/><circle cx="2.5" cy="-1.5" r="2" fill="#9cab4f" stroke="${INK}" stroke-width=".6"/>`,
  rope:   `<circle r="5.5" fill="none" stroke="#a9874e" stroke-width="2.4"/><circle r="2.5" fill="none" stroke="#a9874e" stroke-width="1.6"/>`,
  bag:    `<path d="M-5 6q-3-8 2-9l-1-3h8l-1 3q5 1 2 9z" fill="#9b7a4b" stroke="${INK}" stroke-width=".8"/>`,
  boat:   `<path d="M-8-1h16l-3 5h-10z" fill="#b5503a" stroke="${INK}" stroke-width=".8"/><path d="M-6-1q6-5 12 0" fill="#d9c9a0" stroke="${INK}" stroke-width=".6"/>`,
  bones:  `<circle cy="-3" r="4" fill="#ece4d0" stroke="${INK}" stroke-width=".8"/><circle cx="-1.5" cy="-3" r=".9" fill="${INK}"/><circle cx="1.5" cy="-3" r=".9" fill="${INK}"/><path d="M-6 6l12-4M-6 2l12 4" stroke="#ece4d0" stroke-width="2"/>`,
  egg:    `<ellipse rx="4.5" ry="6" fill="#efe6cc" stroke="${INK}" stroke-width=".8"/><path d="M-4-1l2 1 2-1 2 1 2-1" fill="none" stroke="${GOLD}" stroke-width=".8"/>`,
  tool:   `<path d="M-6 6l8-8" stroke="#6b4a2a" stroke-width="2"/><path d="M-1-7l6 1 2 2-1 6-3-3z" fill="#9aa0a8" stroke="${INK}" stroke-width=".7"/>`,
  idol:   `<path d="M-4 7h8l-1-4 2-4-3-3v-3h-4v3l-3 3 2 4z" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>`,
  torch:  `<path d="M-1 8h2l1-10h-4z" fill="#7a5634" stroke="${INK}" stroke-width=".6"/><path d="M0-9q4 4 0 7q-4-3 0-7z" fill="#f08a2c" stroke="#b5402a" stroke-width=".6"/>`,
  cup:    `<path d="M-5-6h10l-2 7h-6zM-1 1h2v4h3v2h-8v-2h3z" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>`,
  case:   `<rect x="-8" y="-5" width="16" height="10" fill="#6e4a2a" stroke="${INK}" stroke-width=".8"/><rect x="-6" y="-3" width="12" height="6" fill="#bcd3d3" opacity=".8"/>`,
  rug:    `<rect x="-8" y="-5" width="16" height="10" fill="#8f3a2c" stroke="${INK}" stroke-width=".8"/><rect x="-5.5" y="-2.5" width="11" height="5" fill="none" stroke="#e0b04a" stroke-width=".8"/>`,
  table:  `<rect x="-8" y="-5" width="16" height="10" rx="1" fill="#8a6640" stroke="${INK}" stroke-width=".8"/>`,
  box:    `<rect x="-5" y="-5" width="10" height="10" fill="#9b7a4b" stroke="${INK}" stroke-width=".8"/><path d="M-5-5l10 10M5-5l-10 10" stroke="${INK}" stroke-width=".4"/>`,
  mailbox:`<rect x="-5" y="-6" width="10" height="7" rx="3" fill="#9aa0a8" stroke="${INK}" stroke-width=".8"/><path d="M0 1v7" stroke="${INK}" stroke-width="1.6"/><path d="M4-5v-3h3v2h-3" fill="#b5402a" stroke="${INK}" stroke-width=".5"/>`,
  bell:   `<path d="M-5 4q0-10 5-10t5 10zM-6 4h12" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/><circle cy="6" r="1.4" fill="${INK}"/>`,
  candle: `<rect x="-2" y="-2" width="4" height="9" fill="#efe6cc" stroke="${INK}" stroke-width=".6"/><path d="M0-8q2.5 3 0 5q-2.5-2 0-5z" fill="#f2a33a"/>`,
  coffin: `<path d="M-3-8h6l3 4-2 12h-8l-2-12z" fill="#6e4a2a" stroke="${INK}" stroke-width=".8"/>`,
  statue: `<circle cy="-5" r="2.6" fill="#b9b3a6" stroke="${INK}" stroke-width=".6"/><path d="M-4 7v-7l4-3 4 3v7z" fill="#b9b3a6" stroke="${INK}" stroke-width=".6"/>`,
  machine:`<rect x="-7" y="-6" width="14" height="12" fill="#8d8a83" stroke="${INK}" stroke-width=".8"/><circle r="3.5" fill="none" stroke="${INK}"/><path d="M-5-4h2" stroke="#b5402a" stroke-width="1.5"/>`,
  door:   `<rect x="-5" y="-8" width="10" height="15" rx="1" fill="#8a5a2b" stroke="${INK}" stroke-width=".9"/><path d="M-5-3h10M-5 3h10" stroke="${INK}" stroke-width=".5"/><circle cx="2.8" r="1" fill="${GOLD}"/>`,
  window: `<rect x="-7" y="-6" width="14" height="12" fill="#bcd3d3" stroke="${INK}" stroke-width="1"/><path d="M0-6v12M-7 0h14" stroke="${INK}" stroke-width=".8"/>`,
  plant:  `<path d="M0 7V-2" stroke="#4f6b2a" stroke-width="1.4"/><path d="M0 1q-6-1-6-6q5 0 6 5zM0-1q6-1 6-6q-5 0-6 5z" fill="#6f9a3a" stroke="${INK}" stroke-width=".7"/>`,
  lump:   `<path d="M-7 5l2-7 5-3 5 2 2 6-4 3h-7z" fill="#4a4540" stroke="${INK}" stroke-width=".8"/>`,
  plank:  `<rect x="-8" y="-2.5" width="16" height="5" transform="rotate(-30)" fill="#9c7440" stroke="${INK}" stroke-width=".8"/>`,
  chain:  `<g fill="none" stroke="#8d8f94" stroke-width="1.6"><ellipse cx="-4" cy="-3" rx="3" ry="2" transform="rotate(-40 -4 -3)"/><ellipse rx="3" ry="2" transform="rotate(50)"/><ellipse cx="4" cy="3" rx="3" ry="2" transform="rotate(-40 4 3)"/></g>`,
  mirror: `<ellipse rx="5" ry="7" fill="#d8e4e8" stroke="#b8892f" stroke-width="1.6"/><path d="M-2-3l3-2" stroke="#fff" stroke-width="1"/>`,
  cloth:  `<path d="M-4-7h8l3 14h-14z" fill="#5b3d78" stroke="${INK}" stroke-width=".8"/>`,
  music:  `<ellipse cy="3" rx="4" ry="4.5" fill="#8a4b22" stroke="${INK}" stroke-width=".8"/><path d="M0-1V-8" stroke="${INK}" stroke-width="1.4"/>`,
  item:   `<path d="M0-6l1.8 4.2 4.2 1.8-4.2 1.8L0 6l-1.8-4.2L-6 0l4.2-1.8z" fill="${GOLD}" stroke="${INK}" stroke-width=".7"/>`,
  // creatures: token style
  foe:    `<circle r="8" fill="#7a2a22" stroke="${INK}" stroke-width="1"/><circle r="6" fill="#c8b48a"/><path d="M-4-5l1.5 3M4-5l-1.5 3M-3 2q3 2 6 0" stroke="${INK}" stroke-width="1.1" fill="none"/><circle cx="-2" cy="-1" r=".9" fill="${INK}"/><circle cx="2" cy="-1" r=".9" fill="${INK}"/>`,
  npc:    `<circle r="8" fill="#2f5a6e" stroke="${INK}" stroke-width="1"/><circle r="6" fill="#d9c9a0"/><circle cy="-1.5" r="2.4" fill="${INK}" opacity=".75"/><path d="M-4 4.5q4-4 8 0" fill="${INK}" opacity=".75"/>`,
  beast:  `<circle r="8" fill="#5a4a24" stroke="${INK}" stroke-width="1"/><circle r="6" fill="#c8b48a"/><path d="M-4-1l2-4 2 3 2-3 2 4q0 5-4 5t-4-5z" fill="${INK}" opacity=".7"/>`
};
const ICON_KEYS = [
  [/troll|thief|robber|cyclops|grue|dragon|demon|guardian|cerberus|lizard|spirit|ghost|wraith|vampire|bat\b|monster|serpent|giant/, 'foe'],
  [/wizard|gnome|princess|old man|man\b|woman|dungeon ?master|figure|priest|lord|king|banker|warrior|hooded/, 'npc'],
  [/dog|hound|bird|songbird|canary|cat\b|fish|snake|unicorn|horse|beast/, 'beast'],
  [/egg/, 'egg'], [/sword|axe|spear|trident|stiletto|rapier/, 'sword'], [/knife|dagger|blade|stake/, 'blade'],
  [/lamp|lantern|light/, 'lamp'], [/torch/, 'torch'], [/candle/, 'candle'], [/key/, 'key'],
  [/chest|trunk|coffer|safe/, 'chest'], [/emerald|diamond|jewel|gem|crystal|ruby|sapphire|pearl|opal/, 'gem'],
  [/coin|gold|bar\b|bars|zorkmid|treasure|platinum|portrait|painting/, 'coins'],
  [/book|bible|guidebook|tome|manual/, 'book'], [/leaflet|scroll|paper|note|map|card|label|parchment/, 'scroll'],
  [/bottle|flask|vial|water|potion/, 'bottle'], [/sandwich|lunch|garlic|food|cake|cookie|pepper|bread/, 'food'],
  [/rope|coil|cord/, 'rope'], [/sack|bag|pouch|basket/, 'bag'], [/boat|raft|balloon/, 'boat'],
  [/skeleton|bones|skull|body|corpse/, 'bones'], [/screwdriver|wrench|shovel|pump|tool|hammer|pick|tube|matches|match/, 'tool'],
  [/idol|figurine|statuette|scarab|jade|ivory|sceptre|scepter|crown|bracelet|necklace|ring|chalice/, 'idol'],
  [/statue/, 'statue'], [/cup|goblet|trophy/, 'cup'], [/case/, 'case'], [/rug|carpet|mat\b/, 'rug'],
  [/table|desk|altar|bench|counter/, 'table'], [/box|crate|basket|buoy|wand|stick|cube|brick/, 'box'],
  [/mailbox/, 'mailbox'], [/bell/, 'bell'], [/coffin|sarcophagus/, 'coffin'], [/machine|panel|button|bolt|switch/, 'machine'],
  [/\bdoor|gate|portcullis/, 'door'], [/window/, 'window'], [/rose|moss|leaves|leaf|plant|flower|vine|tree|bush|nest/, 'plant'],
  [/bodies/, 'bones'], [/coal|slag|pile|material|plastic|rock|lump/, 'lump'], [/timber|plank|ladder|staff|club|pole/, 'plank'],
  [/chain/, 'chain'], [/mirror/, 'mirror'], [/cloak|hood|robe|cloth|garment/, 'cloth'], [/violin|lute|instrument|flute/, 'music'],
  [/bauble/, 'trinket'], [/teapot|\bpot\b/, 'cup'], [/opener/, 'blade'], [/stamp|brochure|degree/, 'scroll'], [/candy/, 'food'],
  [/cage/, 'box'], [/pedestal/, 'table']
];
// neutral legend names for item icons (no hints about value or purpose)
const ILAB = {sword: 'weapon', blade: 'blade', lamp: 'lamp', key: 'key', chest: 'chest', gem: 'gem', coins: 'coins', trinket: 'trinket', book: 'book', scroll: 'paper',
  bottle: 'bottle', food: 'food', rope: 'rope', bag: 'bag', boat: 'boat', bones: 'remains', egg: 'egg', tool: 'tool', idol: 'figurine', torch: 'torch', cup: 'vessel',
  case: 'case', rug: 'rug', table: 'table', box: 'box', mailbox: 'mailbox', bell: 'bell', candle: 'candles', coffin: 'coffin', statue: 'statue', machine: 'machine',
  door: 'door (object)', window: 'window (object)', foe: 'foe', npc: 'person', beast: 'creature', plant: 'plant', lump: 'lump', plank: 'wood', chain: 'chain', mirror: 'mirror', cloth: 'cloth', music: 'instrument', item: 'object'};
function iconFor(name) {
  const n = String(name).toLowerCase();
  if (/mailbox/.test(n)) return 'mailbox';
  if (/\bcase\b/.test(n)) return 'case';
  for (const [re, k] of ICON_KEYS) if (re.test(n)) return k;
  return 'item';
}

// door glyphs, drawn across a wall at the origin (shared by map and legend)
const DOORG = {
  window: `<rect x="-11" y="-3" width="22" height="6" fill="#bcd3d3" stroke="${INK}" stroke-width="1.3"/><path d="M0-3v6" stroke="${INK}"/>`,
  grate: `<rect x="-10" y="-5" width="20" height="10" fill="#3b3934" stroke="${INK}" stroke-width="1.2"/><path d="M-6-5v10M-2-5v10M2-5v10M6-5v10" stroke="#9aa0a8" stroke-width="1.2"/>`,
  trap: `<rect x="-9" y="-9" width="18" height="18" fill="#7a5634" stroke="${INK}" stroke-width="1.4"/><path d="M-9 0h18" stroke="${INK}"/><circle cx="5" r="1.6" fill="${GOLD}"/>`,
  sealed: `<rect x="-11" y="-4" width="22" height="8" fill="#7a5634" stroke="${INK}" stroke-width="1.3"/><path d="M-10-6l20 12M-10 6l20-12" stroke="#a8835a" stroke-width="2.4"/><path d="M-10-6l20 12M-10 6l20-12" stroke="${INK}" stroke-width=".6"/>`,
  arch: `<rect x="-9" y="-4" width="18" height="8" fill="#a8835a"/><path d="M-9-4v8M9-4v8" stroke="${INK}" stroke-width="2"/>`,
  door: `<rect x="-11" y="-3.5" width="22" height="7" fill="#8a5a2b" stroke="${INK}" stroke-width="1.3"/><circle cx="6" r="1.3" fill="${GOLD}"/>`
};

// ---------- marks ----------
// Everything drawn over the terrain: key -> {l: legend label, d: draw fn, g: legend glyph built from d}.
// render() draws marks only through M(key, svg), which also adds the key to the legend.
const FONT = '"IM Fell English",Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif';
const SST = `font-weight:700;fill:#5a1f12;stroke:${PARCH};stroke-width:2.6px;letter-spacing:.5px`;    // small labels: up, down, +N
const QST = sz => `font:700 ${sz}px Georgia,serif;fill:#ffcf3f;stroke:${INK};stroke-width:3.4px`;    // ? badge
const scl = (s, g) => `<g transform="scale(${s})">${g}</g>`, chip = c => `<rect x="-10" y="-7" width="20" height="14" rx="3" fill="${c}"/>`;
const hatchG = (trap, up) => `<rect x="-8" y="-8" width="16" height="16" fill="${trap ? '#7a5634' : '#3b3934'}" stroke="${INK}" stroke-width="1.3"/>${trap ? `<path d="M-8 0h16" stroke="${INK}"/>` : `<path d="M-4-8v16M0-8v16M4-8v16" stroke="#9aa0a8" stroke-width="1.2"/>`}<path d="M-4 12l4 5 4-5z" transform="${up ? 'rotate(180)' : ''}" fill="${GOLD}" stroke="${INK}" stroke-width=".8"/>`;
const GL = {};
[
  ['you', 'you', f => `${f ? `<circle r="13" fill="#f2c14e" opacity=".55" filter="${f}"/>` : ''}<circle r="8.5" fill="#c9952b" stroke="${INK}" stroke-width="1.8"/><circle r="4.2" fill="#fff1c2" stroke="${INK}" stroke-width=".8"/>`, d => scl(.85, d())],
  ['light', 'light on', (f, k = 1) => [[46, '#ff9f3a', .24], [31, '#ffbe55', .32], [19, '#ffe08a', .48]].map(([r, c, o]) => `<circle r="${r}" fill="${c}" opacity="${f1(o * k)}"${f ? ` filter="${f}"` : ''}/>`).join(''), d => '<circle r="9.5" fill="#1a1510"/>' + scl(.21, d(0, 1.8)) + scl(.4, GL.you.d())],
  ['eyes', 'you, no light', () => `<circle cx="-4" r="1.6" fill="#e8d24a"/><circle cx="4" r="1.6" fill="#e8d24a"/>`, d => GL.dark.d(0, 0, 9, 6.5) + scl(1.2, d())],
  ['exit', 'exit', () => `<path d="M-6-7l11 7-11 7z" fill="${GOLD}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`, d => scl(.9, d())],
  ['updown', 'up / down', up => `<rect x="-8" y="-8" width="16" height="16" rx="1" fill="#a39b8b" stroke="${INK}" stroke-width="1.3"/><path d="${up ? 'M-6 5h12M-5 1h10M-4-3h8' : 'M-4 5h8M-5 1h10M-6-3h12'}" stroke="${INK}" stroke-width="1.6"/>`, d => scl(.85, d(1))],
  ['trapud', 'trap door', up => hatchG(1, up), d => `<g transform="translate(0 -3) scale(.7)">${d()}</g>`],
  ['grateud', 'grating', up => hatchG(0, up), d => `<g transform="translate(0 -3) scale(.7)">${d()}</g>`],
  ['stairs', 'stairs / climb', p => `<path d="${p}" fill="none" stroke="${INK}" stroke-width="16" stroke-dasharray="1.6 4" opacity=".7"/>`, d => scl(.6, `<path d="M-14 0h28" stroke="#cdbb92" stroke-width="20"/>${d('M-14 0h28')}`)],
  ...[['door', 'door'], ['window', 'window'], ['trap', 'trap door'], ['grate', 'grating'], ['sealed', 'sealed door'], ['arch', 'doorway']].map(([k, l]) => [k, l, () => DOORG[k], d => scl(k === 'trap' ? .75 : .8, d())]),
  ['oneway', 'one way', tf => `<path d="M-5-6l7 6-7 6"${tf ? ` transform="${tf}"` : ''} fill="none" stroke="#9b2c1f" stroke-width="2.6" stroke-linecap="round"/>`, d => d('translate(1 0)')],
  ['route', 'long passage', p => `<path d="${p}" fill="none" stroke="#c9b58a" stroke-width="2.2" stroke-dasharray="1 7" stroke-linecap="round" opacity=".75"/>`, d => chip('#050403') + d('M-7 0h14')],
  ['dark', 'dark room', (x, y, rx, ry, f) => `<ellipse cx="${r0(x)}" cy="${r0(y)}" rx="${r0(rx)}" ry="${r0(ry)}" fill="#0b0907" opacity=".85"${f ? ` filter="${f}"` : ''}/>`, d => d(0, 0, 9, 6.5)],
  ['air', 'open air', p => `<path d="${p}" fill="#fff" fill-opacity=".12" stroke="${INK}" stroke-width="1.2" stroke-dasharray="4 4"/>`, d => d('M-10-7h20v14h-20z')],
  ['trees', 'trees', () => `<circle cx="4" cy="5" r="13" fill="#000" opacity=".28"/><path d="M-11 0a5 5 0 0 1 4-8a5 5 0 0 1 8-3a5 5 0 0 1 9 4a5 5 0 0 1 0 9a5 5 0 0 1-7 6a5 5 0 0 1-9-1a5 5 0 0 1-5-7z" fill="#4a5a30" stroke="${INK}" stroke-width="1.2"/><path d="M-6-3a4 4 0 0 1 7-4a4 4 0 0 1 4 4" fill="none" stroke="#7d8f50" stroke-width="2.2" stroke-linecap="round"/><circle r="1.4" fill="${INK}" opacity=".6"/>`, d => scl(.55, d())],
  ['tufts', 'grass', (x, y) => `<path d="M${r0(x)} ${r0(y)}l2-6 2 6M${r0(x + 3)} ${r0(y)}l3-5" fill="none" stroke="#3f4a22" stroke-width="1"/>`, d => scl(1.4, d(-6, 3) + d(1, 4))],
  ['rocks', 'rocks', (x, y) => `<path d="M${r0(x)} ${r0(y)}l4-3 5 1 1 4-6 2z" fill="#9c8a6a" stroke="${INK}" stroke-width=".8"/>`, d => d(-11, 2) + d(0, -1)],
  ['dots', 'sand', (x, y) => `<circle cx="${r0(x)}" cy="${r0(y)}" r="1.2" fill="${INK}" opacity=".5"/>`, d => chip('#d8c28f') + [[-6, -3], [-2, 3], [3, -2], [6, 3], [-6, 4]].map(p => d(...p)).join('')],
  ['hedges', 'hedge', p => `<path d="${p}" fill="none" stroke="#000" stroke-width="15" opacity=".3" transform="translate(3 3)"/><path d="${p}" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#4d6130" stroke-width="11" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#7d9150" stroke-width="3" stroke-dasharray="2 5" stroke-linecap="round"/>`, d => scl(.55, d('M-10 0h20'))],
  ['columns', 'pillars', (x, y) => `<circle cx="${r0(x)}" cy="${r0(y)}" r="5" fill="#e6dfcf" stroke="${INK}" stroke-width="1.2"/>`, d => scl(.8, d(-6, 0) + d(6, 0))],
  ['lava', 'lava', (x, y, rx, ry) => `<ellipse cx="${r0(x)}" cy="${r0(y)}" rx="${r0(rx)}" ry="${r0(ry)}" fill="#e0662b" stroke="#7a1f0e" stroke-width="2"/>`, d => d(0, 0, 9, 6)],
  ['runes', 'floor markings', (x, y, r) => `<circle cx="${r0(x)}" cy="${r0(y)}" r="${r0(r)}" fill="none" stroke="#5b3d78" stroke-width="1.4" stroke-dasharray="3 2"/>`, d => d(0, 0, 7)],
  ['crystals', 'crystals', (x, y) => `<path d="M${r0(x)} ${r0(y)}l3-8 3 8z" fill="#b9e0e6" stroke="${INK}" stroke-width=".7"/>`, d => scl(1.2, d(-8, 4) + d(-3, 6) + d(2, 3))],
  ['mist', 'mist', (x, y) => `<path d="M${r0(x + 8)} ${r0(y - 8)}q10-8 20 0t20 0M${r0(x + 14)} ${r0(y + 6)}q10-8 20 0t20 0" fill="none" stroke="#fff" stroke-width="1.6" opacity=".55"/>`, d => chip('#8f8167') + scl(.5, d(-31, 2))],
  ['timber', 'beams', (x, y, w) => `<path d="M${r0(x + 6)} ${r0(y - 12)}h${r0(w - 12)}M${r0(x + 6)} ${r0(y + 12)}h${r0(w - 12)}" stroke="#6b4a2a" stroke-width="4" opacity=".8"/>`, d => scl(.55, d(-20, 0, 40))],
  ['cracks', 'cracks', (x, y) => `<path d="M${r0(x + 10)} ${r0(y + 14)}l12 8 6 14 14 4" fill="none" stroke="#7e9ba3" stroke-width="1"/>`, d => scl(.6, d(-26, -27))],
  ['bolts', 'rivets', (x, y, w) => `<path d="M${r0(x + 6)} ${r0(y + 6)}h${r0(w - 12)}" stroke="#5c5a55" stroke-width="2" stroke-dasharray="2 8"/>`, d => d(-16, -6, 32)],
  ['q', 'not examined', null, () => `<text y="6" style="${QST(17)};paint-order:stroke;text-anchor:middle">?</text>`],
  ['more', 'more objects', null, () => `<text y="4" style="font-size:11px;${SST};font-family:${FONT.replace(/"/g, "'")};paint-order:stroke;text-anchor:middle">+2</text>`]
].forEach(([k, l, d, g]) => GL[k] = {l, d, g});
// a carried light source is on (state.light overrides, for the compact CDN state)
const lightOn = st => st.light !== undefined ? !!st.light : (st.lit || []).some(i => (st.inv || []).includes(i));
const legendEntry = k => k.startsWith('i:') ? (ICON[k.slice(2)] && ILAB[k.slice(2)] ? [k, ILAB[k.slice(2)], scl(.95, ICON[k.slice(2)])] : null) : GL[k] ? [k, GL[k].l, GL[k].g(GL[k].d)] : null;

// ---------- utils ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function f1(v) { return (Math.round(v * 10) / 10).toString(); }
function r0(v) { return Math.round(v); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function parseEx(v) { const a = String(v).split('|'); return {to: a[0], k: a[1] || '', side: a[2] || ''}; }

// smooth closed curve through points (Catmull-Rom -> cubic)
function smooth(pts) {
  const n = pts.length, P = pts.map(p => [r0(p[0]), r0(p[1])]);
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const c1 = [r0((p2[0] - p0[0]) / 6), r0((p2[1] - p0[1]) / 6)], c2 = [r0(p2[0] - (p3[0] - p1[0]) / 6 - p1[0]), r0(p2[1] - (p3[1] - p1[1]) / 6 - p1[1])];
    d += `c${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0] - p1[0]} ${p2[1] - p1[1]}`;
  }
  return d.replace(/ -/g, '-') + 'Z';
}
// ---------- geometry ----------
function geom(id, r) {
  const t = T[r.t] || T.stone, fam = t.fam;
  const [px, py] = r.p, [zw, zh] = r.z || [1, 1];
  let x0, y0, w, h;
  if (r.b) { x0 = px * C + r.b[0]; y0 = py * C + r.b[1]; w = r.b[2]; h = r.b[3]; }
  else {
    const ins = fam === 'open' ? 7 : fam === 'water' ? 10 : fam === 'air' ? 22 : (t.small ? 20 : 14);
    x0 = px * C + ins; y0 = py * C + ins; w = zw * C - 2 * ins; h = zh * C - 2 * ins;
  }
  const sh = r.sh || t.sh || (fam === 'open' || fam === 'water' ? 'blob' : 'rect');
  const cx = x0 + w / 2, cy = y0 + h / 2, x1 = x0 + w, y1 = y0 + h;
  let d;
  if (sh === 'rect') d = `M${r0(x0)} ${r0(y0)}H${r0(x1)}V${r0(y1)}H${r0(x0)}Z`;
  else if (sh === 'oct') { const c = r0(Math.min(w, h) * .29); d = `M${r0(x0 + c)} ${r0(y0)}H${r0(x1 - c)}L${r0(x1)} ${r0(y0 + c)}V${r0(y1 - c)}L${r0(x1 - c)} ${r0(y1)}H${r0(x0 + c)}L${r0(x0)} ${r0(y1 - c)}V${r0(y0 + c)}Z`; }
  else if (sh === 'round') d = `M${r0(x0)} ${r0(cy)}A${r0(w / 2)} ${r0(h / 2)} 0 1 0 ${r0(x1)} ${r0(cy)}A${r0(w / 2)} ${r0(h / 2)} 0 1 0 ${r0(x0)} ${r0(cy)}Z`;
  else { // cave / blob
    const R = rng(hash(id)), n = sh === 'blob' ? 9 : 8, pts = [];
    const jit = sh === 'blob' ? .16 : .2;
    for (let i = 0; i < n; i++) {
      const a = (i + (R() - .5) * .5) / n * Math.PI * 2, k = 1 - R() * jit;
      pts.push([cx + Math.cos(a) * w / 2 * k, cy + Math.sin(a) * h / 2 * k]);
    }
    d = smooth(pts);
  }
  const round = sh !== 'rect' && sh !== 'oct';
  const zx0 = fam === 'open' ? px * C + 16 : x0, zy0 = fam === 'open' ? py * C + 16 : y0, zx1 = fam === 'open' ? (px + zw) * C - 16 : x1, zy1 = fam === 'open' ? (py + zh) * C - 16 : y1;
  function anchor(dir) {
    const v = DV[dir]; if (!v) return null;
    let x, y;
    if (fam === 'open') { x = v[0] ? (v[0] > 0 ? zx1 : zx0) : cx; y = v[1] ? (v[1] > 0 ? zy1 : zy0) : cy; return [x - v[0] * 6, y - v[1] * 6, v]; }
    if (round) { const k = .9; x = cx + v[0] * w / 2 * k * (Math.abs(v[0]) < 1 ? 1.1 : 1); y = cy + v[1] * h / 2 * k * (Math.abs(v[1]) < 1 ? 1.1 : 1); }
    else if (v[0] && v[1]) { x = v[0] > 0 ? x1 - 9 : x0 + 9; y = v[1] > 0 ? y1 - 9 : y0 + 9; }
    else { x = v[0] ? (v[0] > 0 ? x1 : x0) : cx; y = v[1] ? (v[1] > 0 ? y1 : y0) : cy; }
    // pull inward so corridor floors overlap the wall line
    return [x - v[0] * 6, y - v[1] * 6, v];
  }
  return {id, r, t, fam, d, x0, y0, x1, y1, w, h, cx, cy, sh, anchor, z: [zx0, zy0, zx1, zy1]};
}
function dirToward(a, b) {
  const dx = b.cx - a.cx, dy = b.cy - a.cy, ang = Math.atan2(dy, dx);
  const k = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  return ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][k];
}

// ---------- main ----------
function render(atlas, st, opt) {
  opt = opt || {};
  const rooms = atlas.rooms, here = st.here, H = rooms[here];
  if (!H) throw new Error('unknown room: ' + here);
  const sheet = opt.sheet || H.s || 'main', onSheet = (H.s || 'main') === sheet;
  const pre = opt.idp || ('z' + (hash(JSON.stringify(st) + JSON.stringify(opt)) % 1679616).toString(36));   // ids differ per state and view
  const id = n => pre + n;
  const visited = new Set(st.visited || []); if (onSheet) visited.add(here);
  const blind = new Set(st.blind || []);
  const found = new Set(st.found || []);
  const trav = new Set((st.trav || []).map(s => s.split('>')[0]));
  const seen = st.seen || {};
  const vis = [...visited].filter(k => rooms[k] && (rooms[k].s || 'main') === sheet);
  const G = {}; vis.forEach(k => G[k] = geom(k, rooms[k]));

  // ---- exits -> corridors & stubs
  const links = [], stubs = [], doors = [], stairs = [];
  // every mark goes through M: it records the key for the legend (audit mode also tags it); B tags terrain and labels in audit mode
  const A = opt.audit, LG = new Set(), M = (k, s) => { LG.add(k); return A ? `<g data-k="${k}">${s}</g>` : s; }, B = (k, s) => A ? `<g data-b="${k}">${s}</g>` : s;
  const done = new Set();
  const exKnown = (k, dir, e) => {
    if (/!$/.test(e.k) && !found.has(k + ':' + dir)) return false;    // secret, not found
    if (rooms[k].mz && !trav.has(k + ':' + dir)) return false;          // maze: only exits tried
    return true;
  };
  // known ways from p to q, compass first
  const ways = (p, q) => Object.keys(rooms[p].x || {}).filter(d => { const e = parseEx(rooms[p].x[d]); return e.to === q && exKnown(p, d, e); }).sort((d, f) => ORDER.indexOf(d) - ORDER.indexOf(f));
  const upDown = w => w.find(d => d === 'u' || d === 'd') || '';
  for (const k of vis) {
    if (blind.has(k)) continue;
    const ex = rooms[k].x || {}, a = G[k];
    const dirs = Object.keys(ex).sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q));
    const targets = new Set();
    for (const dir of dirs) {
      const e = parseEx(ex[dir]);
      if (!exKnown(k, dir, e)) continue;
      const kind = e.k.replace('!', '');
      const tg = e.to, tv = tg !== '?' && visited.has(tg) && G[tg];
      const vert = dir === 'u' || dir === 'd';
      if (targets.has(tg) && tg !== '?') {   // another way to the same room; between explored rooms the link below draws them all
        if (tv && tg !== k) continue;
        if (DV[dir]) stubs.push({a, dir: e.side || dir, kind, dup: 1}); else if (vert) stairs.push({a, dir, kind});
        continue;
      }
      targets.add(tg);
      if (tg === k) { if (DV[dir]) links.push({a, b: a, da: dir, db: dir, self: 1, kind}); continue; }
      if (tv) {
        const key = [k, tg].sort().join('|');
        if (done.has(key)) continue; done.add(key);
        const b = G[tg];
        let da = DV[dir] ? dir : (e.side || dirToward(a, b));
        // find return direction
        const bx = rooms[tg].x || {}; let db = null, back = false;
        for (const d2 of Object.keys(bx).sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q))) {
          const e2 = parseEx(bx[d2]); if (e2.to !== k) continue;
          back = true; if (DV[d2] && exKnown(tg, d2, e2)) { db = d2; break; }
        }
        if (!db) db = dirToward(b, a);
        if (!DV[dir] && back && DV[db] && !e.side) da = OPP[db] && DV[OPP[db]] && dirToward(a, b) === OPP[db] ? OPP[db] : da;
        const wa = ways(k, tg), wb = blind.has(tg) ? [] : ways(tg, k), va = wa.filter(d => DV[d]), vb = wb.filter(d => DV[d]);
        const up = vert ? dir : upDown(wa), l = {a, b, da, db, kind, vert: up || upDown(wb), vb: !up, oneway: !back && !blind.has(tg)};
        if (va.length < 2 && vb.length < 2) { links.push(l); continue; }
        // several ways: pair the doors that face each other best, spare ones join the nearest door
        const out = (g, d) => { const q = g.anchor(d); return [q[0] + q[2][0] * 40, q[1] + q[2][1] * 40]; }, pairs = [], ua = new Set(), ub = new Set();
        for (const p of va.length ? va : [da]) for (const q of vb.length ? vb : [db]) { const m = out(a, p), n = out(b, q); pairs.push([Math.hypot(m[0] - n[0], m[1] - n[1]), p, q]); }
        pairs.sort((m, n) => m[0] - n[0]);
        for (const spare of [false, true]) for (const [, p, q] of pairs) {
          if (spare ? ua.has(p) && ub.has(q) : ua.has(p) || ub.has(q)) continue;
          links.push({...l, da: p, db: q, kind: ex[p] ? parseEx(ex[p]).k.replace('!', '') : kind, vert: ua.size ? '' : l.vert}); ua.add(p); ub.add(q);
        }
      } else {
        let side = e.side || (DV[dir] ? dir : '');
        if (!side && !vert && rooms[tg] && rooms[tg].p && (rooms[tg].s || 'main') === sheet) side = dirToward(a, geom(tg, rooms[tg]));
        if (vert || !side) { stairs.push({a, dir: vert ? dir : (dir === 'out' ? 'out' : 'in'), kind}); continue; }
        stubs.push({a, dir: side, kind});
      }
    }
    for (const f of rooms[k].f || []) if (!(ex[f[0]] && exKnown(k, f[0], parseEx(ex[f[0]])))) doors.push({a, dir: f[0], kind: f[1]});
  }

  // ---- viewport
  const xs = [], ys = [];
  for (const k of vis) { const g = G[k]; xs.push(g.x0 - 30, g.x1 + 30); ys.push(g.y0 - 30, g.y1 + 30); }
  const structs = Object.entries(atlas.structs || {}).filter(([, s]) => (s.s || 'main') === sheet && (s.show || []).some(x => visited.has(x)));
  for (const [, s] of structs) { xs.push(s.b[0] - 20, s.b[0] + s.b[2] + 20); ys.push(s.b[1] - 20, s.b[1] + s.b[3] + 20); }
  if (!xs.length) {   // nothing explored on this sheet yet
    const v = [0, 0, 300, 240];
    return {svg: `<svg ${opt.xmlns ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}id="${pre}" viewBox="0 0 300 240" width="100%" style="display:block;border-radius:10px">${B('void', '<rect width="300" height="240" fill="#050403"/>')}${B('label', `<text x="150" y="124" style="font:italic 15px ${FONT.replace(/"/g, "'")};fill:#8a7a5c;text-anchor:middle">Nothing mapped here yet</text>`)}</svg>`, view: v, sheet, legend: []};
  }
  let bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const zoom = opt.zoom || 'player';
  if (zoom !== 'player') { bx0 -= 40; bx1 += 40; by0 -= 40; by1 += 40; }
  const hg = onSheet ? G[here] : null;
  if (zoom === 'region' && hg) {
    const rx = [], ry = [];
    for (const k of vis) if (H.g ? rooms[k].g === H.g : Math.hypot(G[k].cx - hg.cx, G[k].cy - hg.cy) < 360) { const g = G[k]; rx.push(g.x0 - 40, g.x1 + 40); ry.push(g.y0 - 40, g.y1 + 40); }
    bx0 = Math.min(...rx); bx1 = Math.max(...rx); by0 = Math.min(...ry); by1 = Math.max(...ry);
  }
  const MINW = opt.minW || 300, MAXW = zoom === 'player' ? (opt.maxW || 400) : 1e9, MAXH = zoom === 'player' ? (opt.maxH || 400) : 1e9;
  let vw = Math.max(MINW, Math.min(bx1 - bx0, MAXW)), vh = Math.max(MINW * .8, Math.min(by1 - by0, MAXH));
  if (zoom !== 'player') { const asp = opt.aspect || 1.1; if (vh / vw > asp) vw = vh / asp; if (vw / vh > 1.6) vh = vw / 1.6; }
  const clamp = (c, lo, hi, span) => (hi - lo <= span) ? (lo + hi) / 2 : Math.min(Math.max(c, lo + span / 2), hi - span / 2);
  const ccx = zoom === 'player' && hg ? clamp(hg.cx, bx0, bx1, vw) : (bx0 + bx1) / 2;
  const ccy = zoom === 'player' && hg ? clamp(hg.cy, by0, by1, vh) : (by0 + by1) / 2;
  let vx = r0(ccx - vw / 2), vy = r0(ccy - vh / 2); vw = r0(vw); vh = r0(vh);
  const sc = vw / 520; // label scale for zoomed out views
  // opt.win [x, y, w, h]: draw only that part of the view
  const win = opt.win;
  if (win) { vx = Math.floor(win[0]); vy = Math.floor(win[1]); vw = Math.ceil(win[0] + win[2]) - vx; vh = Math.ceil(win[1] + win[3]) - vy; }
  const cm = zoom === 'player' ? 24 : 80, inView = g => g.x1 > vx - cm && g.x0 < vx + vw + cm && g.y1 > vy - cm && g.y0 < vy + vh + cm;
  const linkIn = (a, b) => inView(a) || inView(b) || (win && inView({x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1)}));
  // filters cover the view plus a margin: Safari drops a filtered layer larger than about 16 million pixels, which hides the whole map
  const pad = r0(40 * Math.max(1, sc * .8)), region = `filterUnits="userSpaceOnUse" x="${vx - pad}" y="${vy - pad}" width="${vw + 2 * pad}" height="${vh + 2 * pad}"`;
  const routes = [];

  // ---- corridor paths
  function cpath(l) {
    const pa = l.a.anchor(l.da), pb = l.b.anchor(l.db);
    if (l.self) {
      const v = pa[2], px = -v[1], py = v[0];
      return `M${r0(pa[0] + px * 10)} ${r0(pa[1] + py * 10)}c${r0(v[0] * 50 + px * 10)} ${r0(v[1] * 50 + py * 10)} ${r0(v[0] * 50 - px * 30)} ${r0(v[1] * 50 - py * 30)} ${r0(-px * 20)} ${r0(-py * 20)}`;
    }
    const dx = pb[0] - pa[0], dy = pb[1] - pa[1], dist = Math.hypot(dx, dy);
    const va = pa[2], vb = pb[2];
    const straight = va[0] === -vb[0] && va[1] === -vb[1] && Math.abs(dx * va[1] - dy * va[0]) < 2 && (dx * va[0] + dy * va[1]) > 0;
    if (straight) return `M${r0(pa[0])} ${r0(pa[1])}L${r0(pb[0])} ${r0(pb[1])}`;
    const L = Math.max(24, Math.min(dist * .45, 140));
    return `M${r0(pa[0])} ${r0(pa[1])}C${r0(pa[0] + va[0] * L)} ${r0(pa[1] + va[1] * L)} ${r0(pb[0] + vb[0] * L)} ${r0(pb[1] + vb[1] * L)} ${r0(pb[0])} ${r0(pb[1])}`;
  }
  function spath(s, len) { const p = s.a.anchor(s.dir), v = p[2]; return {d: `M${r0(p[0])} ${r0(p[1])}l${r0(v[0] * len)} ${r0(v[1] * len)}`, end: [p[0] + v[0] * len, p[1] + v[1] * len], v}; }
  const famOf = (ga, gb) => {
    const fa = ga.fam, fb = gb ? gb.fam : fa;
    if (fa === 'house' && fb === 'house') return 'house';
    if (fa === 'water' && fb === 'water') return 'water';
    if (fa === 'open' || fb === 'open' || fa === 'water' || fb === 'water' || fa === 'air' || fb === 'air') return 'open';
    return 'dun';
  };
  // group geometry by family/style
  const dgR = {}, dgC = {}; // terrain -> path strings
  const allDunR = [], allDunC = [], openR = [], openC = [], waterR = [], waterC = [], stairC = [], oneway = [];
  for (const k of vis) {
    const g = G[k]; if (!inView(g) || blind.has(k)) continue;
    if (g.fam === 'dun') { (dgR[g.r.t] = dgR[g.r.t] || []).push(g.d); allDunR.push(g.d); }
    else if (g.fam === 'open') openR.push(g);
    else if (g.fam === 'water') waterR.push(g);
  }
  for (const l of links) {
    if (!linkIn(l.a, l.b)) continue;
    if (!l.self && Math.hypot(l.a.cx - l.b.cx, l.a.cy - l.b.cy) > 270) { routes.push(l); continue; }
    if (blind.has(l.a.id) && blind.has(l.b.id)) continue;
    const d = cpath(l), fam = famOf(l.a, l.b);
    const src = l.a.fam === 'dun' ? l.a : l.b;
    if (fam === 'house') { if (!l.kind && DV[l.da]) doors.push({a: l.a, dir: l.da, kind: 'arch'}); continue; }
    if (fam === 'dun') { (dgC[src.r.t] = dgC[src.r.t] || []).push(d); allDunC.push(d); }
    else if (fam === 'water') waterC.push(d); else openC.push({d, ga: l.a, gb: l.b});
    if (l.vert && fam !== 'water') stairC.push({d, l});
    if (l.oneway && l.a.fam !== 'water' && l.b.fam !== 'water') oneway.push(l);
  }
  const stubOut = [];
  for (const s of stubs) {
    if (!inView(s.a)) continue;
    const fam = famOf(s.a);
    let sp = spath(s, s.a.fam === 'open' ? 46 : 38);
    const [ex, ey] = sp.end;   // second way to a known room, no space for a passage: marker on the wall, so it doesn't seem to lead next door
    if (fam === 'house' || (s.dup && vis.some(k => { const g = G[k]; return g !== s.a && ex > g.x0 - 22 && ex < g.x1 + 22 && ey > g.y0 - 22 && ey < g.y1 + 22; }))) { sp = spath(s, fam === 'house' ? 14 : 22); stubOut.push({s, sp}); continue; }
    if (fam === 'dun') { (dgC[s.a.r.t] = dgC[s.a.r.t] || []).push(sp.d); allDunC.push(sp.d); }
    else if (fam === 'water') waterC.push(sp.d); else openC.push({d: sp.d, ga: s.a});
    stubOut.push({s, sp});
  }

  // ---- defs
  const used = new Set(), defs = [];
  const pat = k => { if (!used.has(k)) { used.add(k); defs.push(PAT[k](id(k))); } return `url(#${id(k)})`; };
  const out = [];
  const W = s => out.push(s);
  const join = a => a.join('');

  // background void
  W(B('void', `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#050403"/>`));
  // reveal mask geometry
  const mk = [];
  for (const k of vis) { const g = G[k]; if (!inView(g)) continue; const pad = g.fam === 'open' ? 6 : 26; mk.push(`<rect x="${r0(g.x0 - pad)}" y="${r0(g.y0 - pad)}" width="${r0(g.w + 2 * pad)}" height="${r0(g.h + 2 * pad)}" rx="30"/>`); }
  for (const [, s] of structs) mk.push(`<rect x="${s.b[0] - 16}" y="${s.b[1] - 16}" width="${s.b[2] + 32}" height="${s.b[3] + 32}" rx="20"/>`);
  const mkC = [...allDunC, ...waterC, ...openC.map(o => o.d)];
  defs.push(`<filter color-interpolation-filters="sRGB" id="${id('fg')}" ${region}><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="34" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="${f1(7 * Math.max(1, sc * .8))}"/></filter>`);
  const maskAt = defs.length; defs.push('');
  defs.push(`<filter color-interpolation-filters="sRGB" id="${id('pp')}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="5" seed="11"/><feColorMatrix values=".55 0 0 0 .47 .53 0 0 0 .4 .46 0 0 0 .27 0 0 0 0 1"/></filter>`);
  defs.push(`<filter color-interpolation-filters="sRGB" id="${id('r')}" ${region}><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>`);
  defs.push(`<filter color-interpolation-filters="sRGB" id="${id('b')}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>`);

  W(`<g mask="url(#${id('m')})">`);
  if (A) W('<g data-b="terrain">');
  W(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${PARCH}" filter="url(#${id('pp')})"/>`);

  // --- open terrain ground: patches with ink outline, trails
  const ref = (name, d) => { defs.push(`<path id="${id(name)}" d="${d}"/>`); return a => `<use href="#${id(name)}" ${a}/>`; };
  const ob = openR.map(g => g.d).join(''), tr = openC.map(o => o.d).join('');
  const uOB = ob ? ref('OB', ob) : null, uTR = tr ? ref('TR', tr) : null;
  if (ob || tr) {
    W(`<g filter="url(#${id('r')})">`);
    const byFl = {};
    for (const g of openR) (byFl[g.t.fl] = byFl[g.t.fl] || []).push(g.d);
    const fls = Object.keys(byFl);
    if (ob) W(uOB(`fill="#000" opacity=".25" transform="translate(3 4)"`));
    for (const fl of fls) W(fls.length === 1 ? uOB(`fill="${pat(fl)}"`) : `<path d="${byFl[fl].join('')}" fill="${pat(fl)}"/>`);
    if (ob) W(uOB(`fill="none" stroke="${INK}" stroke-width="1.8" opacity=".8"`));
    if (tr) W(uTR(`fill="none" stroke="#7d6040" stroke-width="18" stroke-linecap="round" opacity=".7"`) + uTR(`fill="none" stroke="#c4a674" stroke-width="13" stroke-linecap="round"`) + uTR(`fill="none" stroke="${INK}" stroke-width=".8" stroke-dasharray="1 6" opacity=".55"`));
    W(`</g>`);
  }
  // --- water
  const wd = waterR.map(g => g.d).join(''), wc = waterC.join('');
  if (wd || wc) {
    const uWD = wd ? ref('WD', wd) : () => '', uWC = wc ? ref('WC', wc) : () => '';
    W(`<g filter="url(#${id('r')})">`);
    W(uWD(`fill="#2e4a52" stroke="#2e4a52" stroke-width="7"`) + uWC(`fill="none" stroke="#2e4a52" stroke-width="44" stroke-linecap="round"`));
    W(uWD(`fill="${pat('water')}"`) + uWC(`fill="none" stroke="${pat('water')}" stroke-width="36" stroke-linecap="round"`));
    W(`</g>`);
    for (const g of waterR) if (g.t.fl === 'deep') W(`<path d="${g.d}" fill="${pat('deep')}" opacity=".9"/>`);
  }
  // --- structures (house etc.)
  for (const [sk, s] of structs) {
    const [x, y, w, h] = s.b;
    W(`<rect x="${x + 6}" y="${y + 8}" width="${w}" height="${h}" fill="#000" opacity=".35" filter="url(#${id('b')})"/>`);
    W(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#14110d" stroke="${INK}" stroke-width="15"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${pat('white')}" stroke-width="11"/>`);
  }
  // house-interior rooms
  for (const k of vis) {
    const g = G[k]; if (g.fam !== 'house' || blind.has(k)) continue;
    W(`<path d="${g.d}" fill="${pat('plank')}" stroke="${INK}" stroke-width="5"/><path d="${g.d}" fill="none" stroke="${pat('white')}" stroke-width="3"/>`);
  }
  // --- dungeon family: hatch halo, walls, floors (geometry stored once per terrain, reused via <use>)
  const DR = allDunR.length, DC = allDunC.length;
  let allR = '', allC = '';
  for (const t in dgR) { defs.push(`<path id="${id('R' + t)}" d="${dgR[t].join('')}"/>`); allR += `<use href="#${id('R' + t)}"/>`; }
  for (const t in dgC) { defs.push(`<path id="${id('C' + t)}" d="${dgC[t].join('')}"/>`); allC += `<use href="#${id('C' + t)}"/>`; }
  if (DR || DC) {
    const gR = a => allR ? `<g ${a}>${allR}</g>` : '', gC = a => allC ? `<g ${a}>${allC}</g>` : '';
    const per = (obj, k, a) => Object.keys(obj).map(t => `<use href="#${id(k + t)}" ${a(T[t] || T.stone)}/>`).join('');
    W(`<g filter="url(#${id('r')})">`);
    W(gR(`fill="none" stroke="${pat('hatch')}" stroke-width="58" stroke-linejoin="round"`));
    W(gC(`fill="none" stroke="${pat('hatch')}" stroke-width="74" stroke-linecap="round"`));
    W(gR(`fill="none" stroke="${INK}" stroke-width="24" stroke-linejoin="round"`));
    W(gC(`fill="none" stroke="${INK}" stroke-width="42" stroke-linecap="round"`));
    W(per(dgR, 'R', t => `fill="none" stroke="${pat(t.wl)}" stroke-width="19" stroke-linejoin="round"`));
    W(per(dgC, 'C', t => `fill="none" stroke="${pat(t.wl)}" stroke-width="37" stroke-linecap="round"`));
    W(gR(`fill="none" stroke="${INK}" stroke-width="3"`));
    W(gC(`fill="none" stroke="${INK}" stroke-width="23" stroke-linecap="round"`));
    W(per(dgR, 'R', t => `fill="${pat(t.fl)}"`));
    W(per(dgC, 'C', t => `fill="none" stroke="${pat(t.fl)}" stroke-width="20" stroke-linecap="round"`));
    W(`</g>`);
    defs.push(`<mask id="${id('fm')}" maskUnits="userSpaceOnUse" x="${vx}" y="${vy}" width="${vw}" height="${vh}">${gR('fill="#fff"')}${gC('fill="none" stroke="#fff" stroke-width="20"')}</mask>`);
    W(`<g mask="url(#${id('fm')})" opacity=".5"><g filter="url(#${id('bw')})" fill="none" stroke="#000" stroke-width="12">${allR}</g></g>`);
    defs.push(`<filter color-interpolation-filters="sRGB" id="${id('bw')}" ${region}><feGaussianBlur stdDeviation="3.5"/></filter>`);
  }
  if (A) W('</g>');
  // long jumps: dotted route line with short stubs at both ends
  const routeSvg = routes.map(l => {
    const pa = l.a.anchor(l.da), pb = l.b.anchor(l.db), va = pa[2], vb = pb[2];
    return M('route', GL.route.d(`M${r0(pa[0])} ${r0(pa[1])}C${r0(pa[0] + va[0] * 60)} ${r0(pa[1] + va[1] * 60)} ${r0(pb[0] + vb[0] * 60)} ${r0(pb[1] + vb[1] * 60)} ${r0(pb[0])} ${r0(pb[1])}`));
  }).join('');
  // stairs along vertical links
  for (const sc2 of stairC) W(M('stairs', GL.stairs.d(sc2.d)));
  // self-loop arrows / one-way chevrons
  for (const l of oneway) {
    if (!inView(l.a)) continue;
    const pa = l.a.anchor(l.da), pb = l.b.anchor(l.db), mx = (pa[0] + pb[0]) / 2 + (pa[2][0] + pb[2][0]) * 12, my = (pa[1] + pb[1]) / 2 + (pa[2][1] + pb[2][1]) * 12;
    const ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]) * 180 / Math.PI;
    W(M('oneway', GL.oneway.d(`translate(${r0(mx)} ${r0(my)}) rotate(${r0(ang)})`)));
  }

  // --- per-room decorations
  const deco = [];
  let treeUsed = false;
  for (const k of vis) {
    const g = G[k]; if (!inView(g) || blind.has(k)) continue;
    const R = rng(hash(k) ^ 99), dk = g.t.deco;
    if (dk === 'trees') {
      treeUsed = true;
      const [zx0, zy0, zx1, zy1] = g.z, lanes = Object.keys(rooms[k].x || {}).map(d => DV[d]).filter(Boolean);
      const nx = Math.max(3, Math.round((zx1 - zx0 + 24) / 26)), ny = Math.max(3, Math.round((zy1 - zy0 + 24) / 26));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const tx = zx0 - 8 + (i + .5) * (zx1 - zx0 + 16) / nx + (R() - .5) * 10, ty = zy0 - 8 + (j + .5) * (zy1 - zy0 + 16) / ny + (R() - .5) * 10;
        const dx = tx - g.cx, dy = ty - g.cy, dd = Math.hypot(dx, dy);
        if (dd < (g.t.clear || 27)) continue;
        let clear = true;
        for (const v of lanes) { const along = dx * v[0] + dy * v[1], perp = Math.abs(dx * v[1] - dy * v[0]); if (along > 0 && perp < 15) clear = false; }
        if (!clear) continue;
        deco.push(M('trees', `<use href="#${id('tr')}" transform="translate(${r0(tx)} ${r0(ty)}) scale(${f1(.75 + R() * .45)}) rotate(${r0(R() * 360)})"/>`));
      }
    } else if (dk === 'tufts' || dk === 'rocks' || dk === 'dots') {
      for (let i = 0; i < 5; i++) {
        const tx = g.x0 + g.w * (.15 + R() * .7), ty = g.y0 + g.h * (.15 + R() * .7);
        deco.push(M(dk, GL[dk].d(tx, ty)));
      }
    } else if (dk === 'hedges') {
      const [a0, b0, a1, b1] = g.z, ex = rooms[k].x || {}, segs = [];
      const side = (dir, x0s, y0s, x1s, y1s) => {
        if (!ex[dir]) { segs.push(`M${r0(x0s)} ${r0(y0s)}L${r0(x1s)} ${r0(y1s)}`); return; }
        const mx = (x0s + x1s) / 2, my = (y0s + y1s) / 2, ux = Math.sign(x1s - x0s) * 16, uy = Math.sign(y1s - y0s) * 16;
        segs.push(`M${r0(x0s)} ${r0(y0s)}L${r0(mx - ux)} ${r0(my - uy)}M${r0(mx + ux)} ${r0(my + uy)}L${r0(x1s)} ${r0(y1s)}`);
      };
      side('n', a0, b0, a1, b0); side('s', a0, b1, a1, b1); side('w', a0, b0, a0, b1); side('e', a1, b0, a1, b1);
      const hd = segs.join('');
      deco.push(M(dk, GL.hedges.d(hd)));
    } else if (dk === 'columns') {
      const c = 10;
      for (const [px, py] of [[g.x0 + c, g.y0 + c], [g.x1 - c, g.y0 + c], [g.x0 + c, g.y1 - c], [g.x1 - c, g.y1 - c]]) deco.push(M(dk, GL.columns.d(px, py)));
    } else if (dk === 'lava') {
      deco.push(M(dk, GL.lava.d(g.cx + g.w * .15, g.cy - g.h * .15, g.w * .14, g.h * .1)));
    } else if (dk === 'runes') {
      const rr = Math.min(g.w, g.h) * .3;
      deco.push(M(dk, GL.runes.d(g.cx, g.cy - 4, rr)));
    } else if (dk === 'crystals') {
      for (let i = 0; i < 4; i++) { const tx = g.x0 + g.w * (.2 + R() * .6), ty = g.y0 + g.h * (.2 + R() * .5); deco.push(M(dk, GL.crystals.d(tx, ty))); }
    } else if (dk === 'mist') {
      deco.push(M(dk, GL.mist.d(g.x0, g.cy)));
    } else if (dk === 'timber') {
      deco.push(M(dk, GL.timber.d(g.x0, g.cy, g.w)));
    } else if (dk === 'cracks') {
      deco.push(M(dk, GL.cracks.d(g.x0, g.y0)));
    } else if (dk === 'bolts') {
      deco.push(M(dk, GL.bolts.d(g.x0, g.y0, g.w)));
    }
    if (g.fam === 'air') deco.push(M('air', GL.air.d(g.d)));
  }
  if (treeUsed) defs.push(`<g id="${id('tr')}">${GL.trees.d()}</g>`);
  W(join(deco));

  // --- blind rooms (visited in darkness)
  for (const k of vis) {
    if (!blind.has(k)) continue; const g = G[k]; if (!inView(g)) continue;
    W(M('dark', GL.dark.d(g.cx, g.cy, g.w * .55, g.h * .55, `url(#${id('b')})`)));
  }

  // --- stub markers, doors, stairs
  const mark = []; let triUsed = false;
  for (const {s, sp} of stubOut) {
    const [ex, ey] = sp.end, v = sp.v, ang = Math.atan2(v[1], v[0]) * 180 / Math.PI;
    triUsed = true;
    mark.push(M('exit', `<use href="#${id('tri')}" transform="translate(${r0(ex - v[0] * 8)} ${r0(ey - v[1] * 8)}) rotate(${r0(ang)})"/>`));
    if (s.kind) doors.push({a: s.a, dir: s.dir, kind: s.kind});
  }
  for (const l of links) if (l.kind && DV[l.da] && inView(l.a)) doors.push({a: l.a, dir: l.da, kind: l.kind});
  for (const dr of doors) {
    if (!inView(dr.a)) continue;
    const p = dr.a.anchor(dr.dir); if (!p) continue;
    const v = p[2], x = p[0] + v[0] * 6, y = p[1] + v[1] * 6, ang = Math.atan2(v[1], v[0]) * 180 / Math.PI + 90;
    const tf = `transform="translate(${r0(x)} ${r0(y)}) rotate(${r0(ang)})"`;
    const dk = dr.kind === 'boarded' || dr.kind === 'nailed' ? 'sealed' : DOORG[dr.kind] ? dr.kind : 'door';
    mark.push(M(dk, `<g ${tf}>${GL[dk].d()}</g>`));
  }
  // in-room stair glyphs (vertical exits to unseen places)
  const corner = {u: [1, -1], d: [1, 1], in: [-1, 1], out: [-1, 1]};
  const scount = {};
  for (const s of stairs) {
    if (!inView(s.a)) continue;
    const c = corner[s.dir] || [-1, -1], n = scount[s.a.id + s.dir] = (scount[s.a.id + s.dir] || 0) + 1;
    if (n > 1) continue;
    const sk = s.kind === 'grate' ? 'grateud' : s.kind === 'trap' ? 'trapud' : 'updown';
    const x = c[0] > 0 ? s.a.x1 - 13 : s.a.x0 + 13, y = c[1] > 0 ? s.a.y1 - 13 : s.a.y0 + 13;
    const lbl = s.dir === 'u' ? 'up' : s.dir === 'd' ? 'down' : s.dir;
    mark.push(M(sk, `<g transform="translate(${r0(x)} ${r0(y)})">${GL[sk].d(s.dir === 'u')}</g>`));
    mark.push(M(sk, `<text x="${r0(x)}" y="${r0(y + (c[1] > 0 ? -12 : 21))}" class="${id('s')}">${lbl}</text>`));
  }
  // vertical link labels
  for (const {l} of stairC) {
    const g = l.vb ? l.b : l.a; if (!inView(g)) continue;
    const p = g.anchor(l.vb ? l.db : l.da), v = p[2];
    mark.push(M('stairs', `<text x="${r0(p[0] + v[0] * 22 + (v[0] ? 0 : 14))}" y="${r0(p[1] + v[1] * 22 + 4)}" class="${id('s')}">${l.vert === 'u' ? 'up' : 'down'}</text>`));
  }
  if (triUsed) defs.push(GL.exit.d().replace('<path', `<path id="${id('tri')}"`));
  W(join(mark));

  // --- items
  const it = [], qs = [], usedIcons = new Set(), exam = st.exam ? new Set(st.exam) : null;
  for (const k of vis) {
    const g = G[k]; if (!inView(g) || blind.has(k)) continue;
    const list = (seen[k] || []).slice(0, 5); if (!list.length) continue;
    const n = list.length, sp = Math.min(19, (g.w - 14) / n), y = g.cy - Math.min(14, g.h * .16), x0 = g.cx - sp * (n - 1) / 2;
    list.forEach((nm, i) => {
      const ic = n === 5 && i === 4 && (seen[k] || []).length > 5 ? null : iconFor(nm);
      if (ic) { usedIcons.add(ic); it.push(M('i:' + ic, `<use href="#${id('i' + ic)}" x="${r0(x0 + i * sp)}" y="${r0(y)}"/>`)); if (exam && !exam.has(nm)) qs.push(M('q', `<text x="${r0(x0 + i * sp + 8)}" y="${r0(y - 3)}" class="${id('q')}">?</text>`)); }
      else it.push(M('more', `<text x="${r0(x0 + i * sp)}" y="${r0(y + 4)}" class="${id('s')}">+${(seen[k] || []).length - 4}</text>`));
    });
  }
  for (const ic of usedIcons) defs.push(`<g id="${id('i' + ic)}">${ICON[ic]}</g>`);
  W(join(it));
  W(`</g>`); // end reveal mask
  {
    const uses = allC + [tr ? 'TR' : '', wc ? 'WC' : ''].filter(Boolean).map(n => `<use href="#${id(n)}"/>`).join('');
    defs[maskAt] = `<mask id="${id('m')}" maskUnits="userSpaceOnUse" x="${vx}" y="${vy}" width="${vw}" height="${vh}"><g fill="#fff" stroke="#fff" filter="url(#${id('fg')})">${join(mk)}${uses ? `<g fill="none" stroke-width="58" stroke-linecap="round">${uses}</g>` : ''}</g></mask>`;
  }
  W(routeSvg);

  // --- player marker
  if (hg) {
    const py = hg.cy + (hg.h > 60 ? hg.h * .08 : 2);
    if (lightOn(st) && !blind.has(here)) W(M('light', `<g transform="translate(${r0(hg.cx)} ${r0(py)})">${GL.light.d(`url(#${id('b')})`)}</g>`));
    if (blind.has(here)) W(M('eyes', `<g transform="translate(${r0(hg.cx)} ${r0(hg.cy - 14)})">${GL.eyes.d()}</g>`));
    else if (hg.fam !== 'open' && hg.fam !== 'water' && hg.fam !== 'air') W(M('you', `<path d="${hg.d}" fill="none" stroke="#f2c14e" stroke-width="3" opacity=".9"/>`));
    W(M('you', `<g transform="translate(${r0(hg.cx)} ${r0(py)})">${GL.you.d(`url(#${id('b')})`)}</g>`));
  }
  W(join(qs));                         // unexamined objects: yellow ?
  // --- labels
  const lab = [];
  for (const k of vis) {
    const g = G[k]; if (!inView(g)) continue;
    const name = blind.has(k) ? 'Darkness' : (rooms[k].n || k);
    const words = name.split(' '); let lines = [name];
    if (name.length > 11 && words.length > 1) {
      let best = 1, bd = 1e9;
      for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' ').length, b = words.slice(i).join(' ').length; if (Math.abs(a - b) < bd) { bd = Math.abs(a - b); best = i; } }
      lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    }
    const ly = (k === here ? g.cy + 28 : g.cy + 16) + (lines.length > 1 ? -2 : 4);
    const yy = Math.min(ly, g.y1 + 8);
    lab.push(`<text x="${r0(g.cx)}" y="${r0(yy)}" class="${id('l')}">${lines.map((t, i) => `<tspan x="${r0(g.cx)}" dy="${i ? 13 : 0}">${esc(t)}</tspan>`).join('')}</text>`);
  }
  for (const [, s] of structs) if (s.n && opt.structLabels) lab.push(`<text x="${s.b[0] + s.b[2] / 2}" y="${s.b[1] - 8}" class="${id('l')}">${esc(s.n)}</text>`);
  W(B('label', join(lab)));
  if (!win) {   // vignette
    defs.push(`<radialGradient id="${id('v')}"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>`);
    W(B('vignette', `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="url(#${id('v')})"/>`));
  }

  const ls = Math.min(1.3, Math.max(1, sc * .6)), fs = f1(12.5 * ls), fss = f1(10 * ls);
  const style = `<style>#${pre} text{font-family:${FONT};text-anchor:middle;paint-order:stroke;stroke-linejoin:round}#${pre} .${id('l')}{font-size:${fs}px;font-style:italic;font-weight:600;fill:${INK};stroke:${PARCH};stroke-width:3.2px}#${pre} .${id('s')}{font-size:${fss}px;${SST}}#${pre} .${id('q')}{${QST(r0(17 * Math.max(1, fs / 12.5)))}}</style>`;
  const svg = `<svg ${opt.xmlns ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}id="${pre}" viewBox="${vx} ${vy} ${vw} ${vh}" width="100%" style="display:block;border-radius:10px">${style}<defs>${defs.join('')}</defs>${out.join('')}</svg>`;
  const legend = Object.keys(GL).concat(Object.keys(ICON).map(k => 'i:' + k)).filter(k => LG.has(k));   // exactly the marks drawn
  return {svg, view: [vx, vy, vw, vh], sheet, legend};
}

// ---------- legend ----------
// keys (render().legend) -> {svg, h}: parchment strip, one entry per mark drawn on the map
function renderLegend(keys, opt) {
  opt = opt || {};
  const ent = [...new Set(keys || [])].map(legendEntry).filter(Boolean);
  if (!ent.length) return {svg: '', h: 0};
  const pre = opt.idp || ('zl' + (hash(ent.map(e => e[0]).join()) % 1679616).toString(36)), id = n => pre + n, W = 400, RH = 24, out = [];
  // fixed grid: 3 equal columns spanning the strip, icons centred in boxes, labels aligned beside them (labels <= 15 chars)
  const NC = 3, PAD = 12, CW = (W - 2 * PAD) / NC, rows = Math.ceil(ent.length / NC);
  ent.forEach(([, label, g], i) => {
    const x = PAD + (i % NC) * CW, cy = 18 + Math.floor(i / NC) * RH;
    out.push(`<g transform="translate(${r0(x + 12)} ${cy})">${g}</g><text x="${r0(x + 28)}" y="${cy + 4}" class="${id('t')}">${label}</text>`);
  });
  const H = 18 + (rows - 1) * RH + 16;
  const style = `<style>#${pre} .${id('t')}{font-family:${FONT};font-size:12.5px;font-style:italic;fill:${INK}}</style>`;
  const defs = `<filter color-interpolation-filters="sRGB" id="${id('p')}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="5" seed="11"/><feColorMatrix values=".55 0 0 0 .47 .53 0 0 0 .4 .46 0 0 0 .27 0 0 0 0 1"/></filter>`;
  const svg = `<svg ${opt.xmlns ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}id="${pre}" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;border-radius:8px;margin-top:6px">${style}<defs>${defs}</defs>` +
    `<rect width="${W}" height="${H}" rx="8" fill="${PARCH}" filter="url(#${id('p')})"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="none" stroke="${INK}" stroke-width="2"/>${out.join('')}</svg>`;
  return {svg, h: H};
}

// ---------- inventory panel ----------
// d: {items:[{n, lt?:1 unlit source|2 lit, tr?:1 revealed treasure}], load?:[w, max]}  -> {svg, h}
// wood frame, scroll banners, ruled parchment: Carried (left), Valuables / Light / Load (right)
function renderInv(d, opt) {
  opt = opt || {};
  const all = d.items || [], pre = opt.idp || ('zi' + (hash(JSON.stringify(d)) % 1679616).toString(36)), id = n => pre + n;
  const W = 400, F = 13, LX = 22, LW = 214, RX = 246, RW = 132, LH = 21, used = new Set(), o = [];
  const carried = all.filter(t => !t.tr), vals = all.filter(t => t.tr);
  const fit = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
  const wrap = (t, n) => { const L = ['']; for (const x of String(t).replace(/-/g, '-\n').split(/\s+/)) { const c = L[L.length - 1], j = c && !c.endsWith('-') ? c + ' ' + x : c + x; if (c && j.length > n) L.push(x); else L[L.length - 1] = j; } return L.slice(0, 3).map(l => fit(l, n + 2)); };
  const icon = (n, x, y, sc) => { const ic = iconFor(n); used.add(ic); return `<use href="#${id('i' + ic)}" transform="translate(${x} ${y}) scale(${sc})"/>`; };
  const banner = (x, y, w, t) => `<g transform="translate(${x} ${y})"><rect x="4" y="2" width="${w - 8}" height="18" rx="3" fill="url(#${id('bn')})" stroke="${INK}" stroke-width="1.1"/><rect x="0" y="0" width="9" height="22" rx="4" fill="url(#${id('rl')})" stroke="${INK}" stroke-width="1.1"/><rect x="${w - 9}" y="0" width="9" height="22" rx="4" fill="url(#${id('rl')})" stroke="${INK}" stroke-width="1.1"/><text x="${w / 2}" y="15.5" class="${id('b')}">${t}</text></g>`;
  const page = (x, y, w, h) => `<g filter="url(#${id('r')})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e3cb9b" stroke="#6b4a2a" stroke-width="1"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id('pv')})"/></g>`;
  const rules = (x, y, w, n, lh) => { let p = ''; for (let i = 1; i <= n; i++) p += `M${x + 6} ${y + i * lh + 2}h${w - 12}`; return `<path d="${p}" stroke="#5a4630" stroke-width=".7" opacity=".5"/>`; };
  const plaque = (x, y, w, h, t) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#d9bd8a" stroke="${INK}" stroke-width="1.1" filter="url(#${id('r')})"/><circle cx="${x + 9}" cy="${y + 9}" r="3.6" fill="#9b3b2a" stroke="${INK}" stroke-width=".8"/><circle cx="${x + w - 9}" cy="${y + 9}" r="3.6" fill="#9b3b2a" stroke="${INK}" stroke-width=".8"/><circle cx="${x + 8}" cy="${y + 8}" r="1.1" fill="#f0b9a0"/><circle cx="${x + w - 10}" cy="${y + 8}" r="1.1" fill="#f0b9a0"/><text x="${x + w / 2}" y="${y + 14}" class="${id('b')}">${t}</text>`;

  // left: Carried
  const top = 52, rowsL = Math.max(4, carried.length), pageL = rowsL * LH + 16;
  o.push(page(LX, top + 14, LW, pageL), rules(LX, top + 24, LW, rowsL, LH), banner(LX - 6, top, LW + 12, 'Carried'));
  carried.forEach((t, i) => {
    const y = top + 24 + i * LH + LH / 2 + 1;
    if (t.lt === 2) o.push(`<circle cx="${LX + 16}" cy="${y - 1}" r="10" fill="#f5c542" opacity=".75" filter="url(#${id('g')})"/>`);
    o.push(icon(t.n, LX + 16, y - 1, 1.05), `<text x="${LX + 32}" y="${y + 4}" class="${id('n')}">${esc(fit(t.n, 27))}</text>`);
    if (t.lt) o.push(`<text x="${LX + LW - 8}" y="${y + 4}" class="${id('t')}"${t.lt === 2 ? '' : ' style="fill:#7d7466"'}>${t.lt === 2 ? 'lit' : 'unlit'}</text>`);
  });
  if (!carried.length) o.push(`<text x="${LX + 12}" y="${top + 24 + LH / 2 + 5}" class="${id('n')}" style="fill:#7d7466">Empty-handed.</text>`);
  const botL = top + 14 + pageL;

  // right: Valuables, Light, Load
  const vl = vals.map(t => wrap(t.n, 16)), vh = Math.max(2, vl.reduce((a, l) => a + l.length, 0));
  const pageR = vh * 16 + 18;
  o.push(page(RX, top + 14, RW, pageR), rules(RX, top + 24, RW, vh, 16), banner(RX - 6, top, RW + 12, 'Valuables'));
  let ln = 0;
  vl.forEach(L => { o.push(`<path transform="translate(${RX + 13} ${top + 24 + ln * 16 + 9})" d="M0-5.5l1.6 3.6 3.9.4-3 2.6.9 3.8L0 2.9l-3.4 2 .9-3.8-3-2.6 3.9-.4z" fill="#f2c14e" stroke="${INK}" stroke-width=".8"/>`);
    L.forEach((l, j) => o.push(`<text x="${RX + 24}" y="${top + 24 + (ln + j) * 16 + 13}" class="${id('v')}">${esc(l)}</text>`)); ln += L.length; });
  if (!vals.length) o.push(`<text x="${RX + 10}" y="${top + 24 + 13}" class="${id('v')}" style="fill:#7d7466">None yet</text>`);
  let y = top + 14 + pageR + 10;
  const lit = all.filter(t => t.lt === 2), src = all.some(t => t.lt);
  o.push(plaque(RX, y, RW, 44, 'Light'));
  if (lit.length) o.push(`<circle cx="${RX + 16}" cy="${y + 31}" r="8" fill="#f5c542" opacity=".75" filter="url(#${id('g')})"/>`, icon(lit[0].n, RX + 16, y + 31, .95), `<text x="${RX + 28}" y="${y + 35}" class="${id('v')}">${esc(fit(lit.map(t => t.n).join(', '), 17))}</text>`);
  else o.push(`<text x="${RX + RW / 2}" y="${y + 35}" class="${id('v')}" style="text-anchor:middle;fill:#7a2a22">${src ? 'none lit' : 'no light source'}</text>`);
  y += 54;
  if (d.load) {
    const [w, m] = d.load, f = Math.min(1, w / m), bw = RW - 24;
    o.push(plaque(RX, y, RW, 50, 'Load'), `<rect x="${RX + 12}" y="${y + 22}" width="${bw}" height="8" rx="2" fill="#efe0bd" stroke="${INK}" stroke-width="1"/><rect x="${RX + 13.5}" y="${y + 23.5}" width="${f1((bw - 3) * f)}" height="5" fill="${f > .8 ? '#7a2a22' : '#8a5a2b'}"/><text x="${RX + RW / 2}" y="${y + 42}" class="${id('t')}" style="text-anchor:middle">${w} / ${m}</text>`);
    y += 60;
  }
  const H = Math.max(botL + 10, y) + F;

  // frame: planks + nails
  const nail = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#3b3631" stroke="#15110d" stroke-width=".8"/><circle cx="${x - .9}" cy="${y - .9}" r="1" fill="#a8a199"/>`;
  const frame = `<rect x="0" y="0" width="${W}" height="${F}" fill="url(#${id('wh')})"/><rect x="0" y="${H - F}" width="${W}" height="${F}" fill="url(#${id('wh')})"/><rect x="0" y="0" width="${F}" height="${H}" fill="url(#${id('wv')})"/><rect x="${W - F}" y="0" width="${F}" height="${H}" fill="url(#${id('wv')})"/>` +
    `<g fill="none" stroke="#1d130a" stroke-width="1.4"><rect x=".7" y=".7" width="${W - 1.4}" height="${H - 1.4}" rx="3"/><rect x="${F}" y="${F}" width="${W - 2 * F}" height="${H - 2 * F}"/><path d="M${F} 0V${F}M${W - F} 0V${F}M${F} ${H}V${H - F}M${W - F} ${H}V${H - F}"/></g>` +
    nail(F / 2, F / 2) + nail(W - F / 2, F / 2) + nail(F / 2, H - F / 2) + nail(W - F / 2, H - F / 2) + nail(W / 2, F / 2) + nail(W / 2, H - F / 2);
  const grain = (k, rot) => `<pattern id="${id(k)}" width="60" height="13" patternUnits="userSpaceOnUse"${rot ? ' patternTransform="rotate(90)"' : ''}><rect width="60" height="13" fill="#6e4b2b"/><path d="M0 3q15 -1.5 30 0t30 0M0 7.5q20 1.5 40 0t20 0M0 11q12 -1 24 0t36 0" fill="none" stroke="#4a3019" stroke-width=".9"/><path d="M0 5q18 1 36 0t24 0" fill="none" stroke="#8a6238" stroke-width=".7"/><ellipse cx="44" cy="6" rx="4" ry="1.6" fill="none" stroke="#4a3019" stroke-width=".7"/></pattern>`;
  const defs = `<filter color-interpolation-filters="sRGB" id="${id('p')}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="4" seed="7"/><feColorMatrix values=".3 0 0 0 .72 .3 0 0 0 .63 .3 0 0 0 .47 0 0 0 0 1"/></filter><filter color-interpolation-filters="sRGB" id="${id('r')}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter><filter color-interpolation-filters="sRGB" id="${id('g')}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter>` +
    `<radialGradient id="${id('pv')}"><stop offset=".55" stop-color="#7a5a32" stop-opacity="0"/><stop offset="1" stop-color="#7a5a32" stop-opacity=".45"/></radialGradient><radialGradient id="${id('sv')}"><stop offset=".6" stop-color="#3d2a14" stop-opacity="0"/><stop offset="1" stop-color="#3d2a14" stop-opacity=".4"/></radialGradient>` +
    `<linearGradient id="${id('bn')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b981"/><stop offset=".5" stop-color="#c29a5e"/><stop offset="1" stop-color="#9c7440"/></linearGradient><linearGradient id="${id('rl')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d5a2e"/><stop offset=".45" stop-color="#e0c592"/><stop offset="1" stop-color="#6e4b23"/></linearGradient>` +
    grain('wh', 0) + grain('wv', 1) + [...used].map(ic => `<g id="${id('i' + ic)}">${ICON[ic]}</g>`).join('');
  const style = `<style>#${pre} text{font-family:${FONT};fill:${INK}}#${pre} .${id('h')}{font-size:19px;letter-spacing:7px;text-anchor:middle;fill:#8a5a2b;stroke:#3d2a14;stroke-width:.6px}#${pre} .${id('b')}{font-size:13px;font-weight:700;text-anchor:middle;fill:#3d2a14}#${pre} .${id('n')}{font-size:12.5px;font-style:italic}#${pre} .${id('v')}{font-size:11.5px;font-style:italic}#${pre} .${id('t')}{font-size:10px;font-weight:700;fill:#7a2a22;text-anchor:end;letter-spacing:.4px}</style>`;
  const svg = `<svg ${opt.xmlns ? 'xmlns="http://www.w3.org/2000/svg" ' : ''}id="${pre}" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;border-radius:6px">${style}<defs>${defs}</defs>` +
    `<rect x="${F}" y="${F}" width="${W - 2 * F}" height="${H - 2 * F}" fill="#000" filter="url(#${id('p')})"/><rect x="${F}" y="${F}" width="${W - 2 * F}" height="${H - 2 * F}" fill="url(#${id('sv')})"/>` +
    `<text x="${W / 2}" y="40" class="${id('h')}">INVENTORY</text>${o.join('')}${frame}</svg>`;
  return {svg, h: H};
}

const api = {render, renderInv, renderLegend, legendEntry, lightOn, GL, T, ICON, ILAB, iconFor, geom, dirToward, esc, C};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZMAP = api;
})(typeof window !== 'undefined' ? window : this);

const Z = module.exports, A = {"1":{"game":"1","title":"Zork I","start":"WEST-OF-HOUSE","max":350,"sheets":{"surface":"Surface","under":"Great Underground Empire","attic":"Attic"},"rooms":{"WEST-OF-HOUSE":{"n":"West of House","s":"surface","t":"grass","x":{"n":"NORTH-OF-HOUSE","s":"SOUTH-OF-HOUSE","w":"FOREST-1","ne":"NORTH-OF-HOUSE","se":"SOUTH-OF-HOUSE","sw":"STONE-BARROW|!","in":"STONE-BARROW|!"},"f":[["e","boarded"]],"g":"House","p":[1,2]},"STONE-BARROW":{"n":"Stone Barrow","s":"surface","t":"stone","x":{"ne":"WEST-OF-HOUSE"},"g":"House","p":[0.4,3.3]},"NORTH-OF-HOUSE":{"n":"North of House","s":"surface","t":"grass","x":{"n":"PATH","e":"EAST-OF-HOUSE","w":"WEST-OF-HOUSE","se":"EAST-OF-HOUSE","sw":"WEST-OF-HOUSE"},"g":"House","p":[2,1],"z":[2,1]},"SOUTH-OF-HOUSE":{"n":"South of House","s":"surface","t":"grass","x":{"s":"FOREST-3","e":"EAST-OF-HOUSE","w":"WEST-OF-HOUSE","ne":"EAST-OF-HOUSE","nw":"WEST-OF-HOUSE"},"g":"House","p":[2,3],"z":[2,1]},"EAST-OF-HOUSE":{"n":"Behind House","s":"surface","t":"grass","x":{"n":"NORTH-OF-HOUSE","s":"SOUTH-OF-HOUSE","e":"CLEARING","w":"KITCHEN|window","nw":"NORTH-OF-HOUSE","sw":"SOUTH-OF-HOUSE","in":"KITCHEN|window"},"g":"House","p":[4,2]},"FOREST-1":{"n":"Forest","s":"surface","t":"forest","x":{"n":"GRATING-CLEARING","s":"FOREST-3","e":"PATH"},"g":"Forest","p":[0,1],"z":[1,2]},"FOREST-2":{"n":"Forest","s":"surface","t":"forest","x":{"s":"CLEARING","e":"MOUNTAINS","w":"PATH"},"g":"Forest","p":[4.5,0]},"MOUNTAINS":{"n":"Forest","s":"surface","t":"forest","x":{"n":"FOREST-2","s":"FOREST-2","w":"FOREST-2"},"g":"Forest","p":[5.5,0]},"FOREST-3":{"n":"Forest","s":"surface","t":"forest","x":{"n":"CLEARING","w":"FOREST-1","nw":"SOUTH-OF-HOUSE"},"g":"Forest","p":[4.6,3.2]},"PATH":{"n":"Forest Path","s":"surface","t":"forest","x":{"n":"GRATING-CLEARING","s":"NORTH-OF-HOUSE","e":"FOREST-2","w":"FOREST-1","u":"UP-A-TREE"},"g":"Forest","p":[2.5,0]},"UP-A-TREE":{"n":"Up a Tree","s":"surface","t":"forest","x":{"d":"PATH"},"g":"Forest","p":[3.5,-1]},"GRATING-CLEARING":{"n":"Clearing","s":"surface","t":"clearing","x":{"s":"PATH","e":"FOREST-2","w":"FOREST-1","d":"GRATING-ROOM|grate!"},"g":"Forest","p":[2.5,-1]},"CLEARING":{"n":"Clearing","s":"surface","t":"clearing","x":{"n":"FOREST-2","s":"FOREST-3","e":"CANYON-VIEW","w":"EAST-OF-HOUSE"},"g":"Forest","p":[5,2]},"KITCHEN":{"n":"Kitchen","s":"surface","t":"house","x":{"e":"EAST-OF-HOUSE|window","w":"LIVING-ROOM","u":"ATTIC","out":"EAST-OF-HOUSE|window"},"g":"House","p":[3,2],"b":[0,22,76,56]},"ATTIC":{"n":"Attic","s":"attic","t":"house","x":{"d":"KITCHEN"},"dk":1,"g":"House","p":[3,2]},"LIVING-ROOM":{"n":"Living Room","s":"surface","t":"house","x":{"e":"KITCHEN","w":"STRANGE-PASSAGE|door!","d":"CELLAR|trap!"},"f":[["w","nailed"]],"g":"House","p":[2,2],"b":[16,22,84,56]},"CELLAR":{"n":"Cellar","s":"under","t":"stone","x":{"n":"TROLL-ROOM","s":"EAST-OF-CHASM","u":"LIVING-ROOM|trap"},"dk":1,"g":"Cellar","p":[4,6]},"TROLL-ROOM":{"n":"The Troll Room","s":"under","t":"stone","x":{"s":"CELLAR","e":"EW-PASSAGE","w":"MAZE-1"},"dk":1,"g":"Cellar","p":[4,5]},"EAST-OF-CHASM":{"n":"East of Chasm","s":"under","t":"cave","x":{"n":"CELLAR","e":"GALLERY"},"dk":1,"g":"Cellar","p":[4,7]},"GALLERY":{"n":"Gallery","s":"under","t":"hall","x":{"n":"STUDIO","w":"EAST-OF-CHASM"},"g":"Cellar","p":[5,7]},"STUDIO":{"n":"Studio","s":"under","t":"stone","x":{"s":"GALLERY","u":"KITCHEN"},"dk":1,"g":"Cellar","p":[5,6]},"MAZE-1":{"n":"Maze","s":"under","t":"maze","x":{"n":"MAZE-1","s":"MAZE-2","e":"TROLL-ROOM","w":"MAZE-4"},"dk":1,"mz":1,"g":"Maze","p":[3,5]},"MAZE-2":{"n":"Maze","s":"under","t":"maze","x":{"s":"MAZE-1","e":"MAZE-3","d":"MAZE-4"},"dk":1,"mz":1,"g":"Maze","p":[3,6]},"MAZE-3":{"n":"Maze","s":"under","t":"maze","x":{"n":"MAZE-4","w":"MAZE-2","u":"MAZE-5"},"dk":1,"mz":1,"g":"Maze","p":[2,6]},"MAZE-4":{"n":"Maze","s":"under","t":"maze","x":{"n":"MAZE-1","e":"DEAD-END-1","w":"MAZE-3"},"dk":1,"mz":1,"g":"Maze","p":[2,5]},"DEAD-END-1":{"n":"Dead End","s":"under","t":"maze","x":{"s":"MAZE-4"},"dk":1,"mz":1,"g":"Maze","p":[2,4]},"MAZE-5":{"n":"Maze","s":"under","t":"maze","x":{"n":"MAZE-3","e":"DEAD-END-2","sw":"MAZE-6"},"dk":1,"mz":1,"g":"Maze","p":[2,7]},"DEAD-END-2":{"n":"Dead End","s":"under","t":"maze","x":{"w":"MAZE-5"},"dk":1,"mz":1,"g":"Maze","p":[3,7]},"MAZE-6":{"n":"Maze","s":"under","t":"maze","x":{"e":"MAZE-7","w":"MAZE-6","u":"MAZE-9","d":"MAZE-5"},"dk":1,"mz":1,"g":"Maze","p":[1,8]},"MAZE-7":{"n":"Maze","s":"under","t":"maze","x":{"s":"MAZE-15","e":"MAZE-8","w":"MAZE-6","u":"MAZE-14","d":"DEAD-END-1"},"dk":1,"mz":1,"g":"Maze","p":[2,8]},"MAZE-8":{"n":"Maze","s":"under","t":"maze","x":{"w":"MAZE-8","ne":"MAZE-7","se":"DEAD-END-3"},"dk":1,"mz":1,"g":"Maze","p":[3,8]},"DEAD-END-3":{"n":"Dead End","s":"under","t":"maze","x":{"n":"MAZE-8"},"dk":1,"mz":1,"g":"Maze","p":[3,9]},"MAZE-9":{"n":"Maze","s":"under","t":"maze","x":{"n":"MAZE-6","s":"MAZE-13","e":"MAZE-10","w":"MAZE-12","nw":"MAZE-9","d":"MAZE-11"},"dk":1,"mz":1,"g":"Maze","p":[1,6]},"MAZE-10":{"n":"Maze","s":"under","t":"maze","x":{"e":"MAZE-9","w":"MAZE-13","u":"MAZE-11"},"dk":1,"mz":1,"g":"Maze","p":[1,4]},"MAZE-11":{"n":"Maze","s":"under","t":"maze","x":{"ne":"GRATING-ROOM","nw":"MAZE-13","sw":"MAZE-12","d":"MAZE-10"},"dk":1,"mz":1,"g":"Maze","p":[0,4]},"GRATING-ROOM":{"n":"Grating Room","s":"under","t":"stone","x":{"sw":"MAZE-11","u":"GRATING-CLEARING|grate"},"dk":1,"g":"Maze","p":[1,3]},"MAZE-12":{"n":"Maze","s":"under","t":"maze","x":{"n":"DEAD-END-4","e":"MAZE-13","sw":"MAZE-11","u":"MAZE-9","d":"MAZE-5"},"dk":1,"mz":1,"g":"Maze","p":[0,6]},"DEAD-END-4":{"n":"Dead End","s":"under","t":"maze","x":{"s":"MAZE-12"},"dk":1,"mz":1,"g":"Maze","p":[0,5]},"MAZE-13":{"n":"Maze","s":"under","t":"maze","x":{"s":"MAZE-10","e":"MAZE-9","w":"MAZE-11","d":"MAZE-12"},"dk":1,"mz":1,"g":"Maze","p":[1,5]},"MAZE-14":{"n":"Maze","s":"under","t":"maze","x":{"s":"MAZE-7","w":"MAZE-15","ne":"MAZE-7","nw":"MAZE-14"},"dk":1,"mz":1,"g":"Maze","p":[1,9]},"MAZE-15":{"n":"Maze","s":"under","t":"maze","x":{"s":"MAZE-7","w":"MAZE-14","se":"CYCLOPS-ROOM"},"dk":1,"mz":1,"g":"Maze","p":[2,9]},"CYCLOPS-ROOM":{"n":"Cyclops Room","s":"under","t":"stone","x":{"e":"STRANGE-PASSAGE|!","nw":"MAZE-15","u":"TREASURE-ROOM"},"dk":1,"g":"Maze","p":[3,10]},"STRANGE-PASSAGE":{"n":"Strange Passage","s":"under","t":"stone","x":{"e":"LIVING-ROOM","w":"CYCLOPS-ROOM","in":"CYCLOPS-ROOM"},"dk":1,"g":"Maze","p":[4,10]},"TREASURE-ROOM":{"n":"Treasure Room","s":"under","t":"vault","x":{"d":"CYCLOPS-ROOM"},"dk":1,"g":"Maze","p":[2,10]},"RESERVOIR-SOUTH":{"n":"Reservoir South","s":"under","t":"shore","x":{"n":"RESERVOIR","e":"DAM-ROOM","w":"STREAM-VIEW","se":"DEEP-CANYON","sw":"CHASM-ROOM"},"dk":1,"g":"Dam","p":[6,2],"z":[2,1]},"RESERVOIR":{"n":"Reservoir","s":"under","t":"lake","x":{"n":"RESERVOIR-NORTH","s":"RESERVOIR-SOUTH","w":"IN-STREAM","u":"IN-STREAM"},"dk":1,"g":"Dam","p":[6,1],"z":[2,1]},"RESERVOIR-NORTH":{"n":"Reservoir North","s":"under","t":"shore","x":{"n":"ATLANTIS-ROOM","s":"RESERVOIR"},"dk":1,"g":"Dam","p":[6,0],"z":[2,1]},"STREAM-VIEW":{"n":"Stream View","s":"under","t":"cave","x":{"e":"RESERVOIR-SOUTH"},"dk":1,"g":"Dam","p":[5,2]},"IN-STREAM":{"n":"Stream","s":"under","t":"river","x":{"e":"RESERVOIR","d":"RESERVOIR","land":"STREAM-VIEW"},"dk":1,"g":"Dam","p":[5,1]},"MIRROR-ROOM-1":{"n":"Mirror Room","s":"under","t":"hall","x":{"n":"COLD-PASSAGE","e":"SMALL-CAVE","w":"TWISTING-PASSAGE"},"dk":1,"g":"Mines","p":[5,-3]},"MIRROR-ROOM-2":{"n":"Mirror Room","s":"under","t":"hall","x":{"n":"NARROW-PASSAGE","e":"TINY-CAVE","w":"WINDING-PASSAGE"},"g":"Hades","p":[6,7]},"SMALL-CAVE":{"n":"Cave","s":"under","t":"cave","x":{"n":"MIRROR-ROOM-1","s":"ATLANTIS-ROOM","w":"TWISTING-PASSAGE","d":"ATLANTIS-ROOM"},"dk":1,"g":"Mines","p":[5.5,-2]},"TINY-CAVE":{"n":"Cave","s":"under","t":"cave","x":{"n":"MIRROR-ROOM-2","w":"WINDING-PASSAGE","d":"ENTRANCE-TO-HADES"},"dk":1,"g":"Hades","p":[7,8]},"COLD-PASSAGE":{"n":"Cold Passage","s":"under","t":"cave","x":{"s":"MIRROR-ROOM-1","w":"SLIDE-ROOM"},"dk":1,"g":"Mines","p":[5,-4]},"NARROW-PASSAGE":{"n":"Narrow Passage","s":"under","t":"cave","x":{"n":"ROUND-ROOM","s":"MIRROR-ROOM-2"},"dk":1,"g":"Round Room","p":[6,6]},"WINDING-PASSAGE":{"n":"Winding Passage","s":"under","t":"cave","x":{"n":"MIRROR-ROOM-2","e":"TINY-CAVE"},"dk":1,"g":"Hades","p":[6,8]},"TWISTING-PASSAGE":{"n":"Twisting Passage","s":"under","t":"cave","x":{"n":"MIRROR-ROOM-1","e":"SMALL-CAVE"},"dk":1,"g":"Mines","p":[4.5,-2]},"ATLANTIS-ROOM":{"n":"Atlantis Room","s":"under","t":"temple","x":{"s":"RESERVOIR-NORTH","u":"SMALL-CAVE"},"dk":1,"g":"Dam","p":[6.5,-1]},"EW-PASSAGE":{"n":"East-West Passage","s":"under","t":"stone","x":{"n":"CHASM-ROOM","e":"ROUND-ROOM","w":"TROLL-ROOM","d":"CHASM-ROOM"},"dk":1,"sh":"rect","g":"Round Room","p":[5,5]},"ROUND-ROOM":{"n":"Round Room","s":"under","t":"hall","x":{"n":"NS-PASSAGE","s":"NARROW-PASSAGE","e":"LOUD-ROOM","w":"EW-PASSAGE","se":"ENGRAVINGS-CAVE"},"dk":1,"sh":"round","g":"Round Room","p":[6,5]},"DEEP-CANYON":{"n":"Deep Canyon","s":"under","t":"cave","x":{"e":"DAM-ROOM","nw":"RESERVOIR-SOUTH","sw":"NS-PASSAGE","d":"LOUD-ROOM"},"dk":1,"g":"Round Room","p":[7,3]},"DAMP-CAVE":{"n":"Damp Cave","s":"under","t":"cave","x":{"e":"WHITE-CLIFFS-NORTH","w":"LOUD-ROOM"},"dk":1,"g":"Round Room","p":[8,4]},"LOUD-ROOM":{"n":"Loud Room","s":"under","t":"cave","x":{"e":"DAMP-CAVE","w":"ROUND-ROOM","u":"DEEP-CANYON"},"dk":1,"sh":"cave","g":"Round Room","p":[7,5]},"NS-PASSAGE":{"n":"North-South Passage","s":"under","t":"stone","x":{"n":"CHASM-ROOM","s":"ROUND-ROOM","ne":"DEEP-CANYON"},"dk":1,"sh":"rect","g":"Round Room","p":[6,4]},"CHASM-ROOM":{"n":"Chasm","s":"under","t":"cave","x":{"s":"NS-PASSAGE","ne":"RESERVOIR-SOUTH","sw":"EW-PASSAGE","u":"EW-PASSAGE"},"dk":1,"g":"Round Room","p":[6,3]},"ENTRANCE-TO-HADES":{"n":"Entrance to Hades","s":"under","t":"mist","x":{"s":"LAND-OF-LIVING-DEAD","u":"TINY-CAVE","in":"LAND-OF-LIVING-DEAD"},"g":"Hades","p":[7,9]},"LAND-OF-LIVING-DEAD":{"n":"Land of the Dead","s":"under","t":"mist","x":{"n":"ENTRANCE-TO-HADES","out":"ENTRANCE-TO-HADES"},"g":"Hades","p":[7,10]},"ENGRAVINGS-CAVE":{"n":"Engravings Cave","s":"under","t":"cave","x":{"e":"DOME-ROOM","nw":"ROUND-ROOM"},"dk":1,"g":"Round Room","p":[7,6]},"EGYPT-ROOM":{"n":"Egyptian Room","s":"under","t":"temple","x":{"w":"NORTH-TEMPLE","u":"NORTH-TEMPLE"},"dk":1,"g":"Temple","p":[9,8]},"DOME-ROOM":{"n":"Dome Room","s":"under","t":"hall","x":{"w":"ENGRAVINGS-CAVE","d":"TORCH-ROOM"},"dk":1,"sh":"round","g":"Temple","p":[8,6]},"TORCH-ROOM":{"n":"Torch Room","s":"under","t":"temple","x":{"s":"NORTH-TEMPLE","d":"NORTH-TEMPLE"},"dk":1,"g":"Temple","p":[8,7]},"NORTH-TEMPLE":{"n":"Temple","s":"under","t":"temple","x":{"n":"TORCH-ROOM","s":"SOUTH-TEMPLE","e":"EGYPT-ROOM","u":"TORCH-ROOM","d":"EGYPT-ROOM","out":"TORCH-ROOM"},"g":"Temple","p":[8,8]},"SOUTH-TEMPLE":{"n":"Altar","s":"under","t":"temple","x":{"n":"NORTH-TEMPLE","d":"TINY-CAVE"},"g":"Temple","p":[8,9]},"DAM-ROOM":{"n":"Dam","s":"under","t":"dam","x":{"n":"DAM-LOBBY","s":"DEEP-CANYON","e":"DAM-BASE","w":"RESERVOIR-SOUTH","d":"DAM-BASE"},"g":"Dam","p":[8,2]},"DAM-LOBBY":{"n":"Dam Lobby","s":"under","t":"dam","x":{"n":"MAINTENANCE-ROOM","s":"DAM-ROOM","e":"MAINTENANCE-ROOM"},"g":"Dam","p":[8,1]},"MAINTENANCE-ROOM":{"n":"Maintenance Room","s":"under","t":"dam","x":{"s":"DAM-LOBBY","w":"DAM-LOBBY"},"dk":1,"g":"Dam","p":[9,0]},"DAM-BASE":{"n":"Dam Base","s":"under","t":"shore","x":{"n":"DAM-ROOM","u":"DAM-ROOM"},"g":"Dam","p":[9,2]},"RIVER-1":{"n":"Frigid River","s":"under","t":"river","x":{"w":"DAM-BASE","d":"RIVER-2","land":"DAM-BASE"},"g":"River","p":[10,2]},"RIVER-2":{"n":"Frigid River","s":"under","t":"river","x":{"d":"RIVER-3"},"dk":1,"g":"River","p":[10,3]},"RIVER-3":{"n":"Frigid River","s":"under","t":"river","x":{"w":"WHITE-CLIFFS-NORTH","d":"RIVER-4","land":"WHITE-CLIFFS-NORTH"},"dk":1,"g":"River","p":[10,4]},"WHITE-CLIFFS-NORTH":{"n":"White Cliffs Beach","s":"under","t":"shore","x":{"s":"WHITE-CLIFFS-SOUTH","w":"DAMP-CAVE"},"dk":1,"g":"River","p":[9,4]},"WHITE-CLIFFS-SOUTH":{"n":"White Cliffs Beach","s":"under","t":"shore","x":{"n":"WHITE-CLIFFS-NORTH"},"dk":1,"g":"River","p":[9,5]},"RIVER-4":{"n":"Frigid River","s":"under","t":"river","x":{"e":"SANDY-BEACH","w":"WHITE-CLIFFS-SOUTH","d":"RIVER-5"},"dk":1,"g":"River","p":[10,5]},"RIVER-5":{"n":"Frigid River","s":"under","t":"river","x":{"e":"SHORE","land":"SHORE"},"g":"River","p":[10,6]},"SHORE":{"n":"Shore","s":"under","t":"shore","x":{"n":"SANDY-BEACH","s":"ARAGAIN-FALLS"},"g":"River","p":[11,6]},"SANDY-BEACH":{"n":"Sandy Beach","s":"under","t":"shore","x":{"s":"SHORE","ne":"SANDY-CAVE"},"dk":1,"g":"River","p":[11,5]},"SANDY-CAVE":{"n":"Sandy Cave","s":"under","t":"cave","x":{"sw":"SANDY-BEACH"},"dk":1,"g":"River","p":[12,4]},"ARAGAIN-FALLS":{"n":"Aragain Falls","s":"surface","t":"river","x":{"n":"SHORE","w":"ON-RAINBOW|!","u":"ON-RAINBOW|!"},"g":"Canyon","p":[10,2]},"ON-RAINBOW":{"n":"On the Rainbow","s":"surface","t":"air","x":{"e":"ARAGAIN-FALLS","w":"END-OF-RAINBOW"},"g":"Canyon","p":[9,2]},"END-OF-RAINBOW":{"n":"End of Rainbow","s":"surface","t":"canyon","x":{"e":"ON-RAINBOW|!","ne":"ON-RAINBOW|!","sw":"CANYON-BOTTOM","u":"ON-RAINBOW|!"},"g":"Canyon","p":[8,2]},"CANYON-BOTTOM":{"n":"Canyon Bottom","s":"surface","t":"canyon","x":{"n":"END-OF-RAINBOW","u":"CLIFF-MIDDLE"},"g":"Canyon","p":[7,3]},"CLIFF-MIDDLE":{"n":"Rocky Ledge","s":"surface","t":"canyon","x":{"u":"CANYON-VIEW","d":"CANYON-BOTTOM"},"g":"Canyon","p":[7,2]},"CANYON-VIEW":{"n":"Canyon View","s":"surface","t":"canyon","x":{"e":"CLIFF-MIDDLE","w":"FOREST-3","nw":"CLEARING","d":"CLIFF-MIDDLE"},"g":"Canyon","p":[6,2]},"MINE-ENTRANCE":{"n":"Mine Entrance","s":"under","t":"mine","x":{"s":"SLIDE-ROOM","w":"SQUEEKY-ROOM","in":"SQUEEKY-ROOM"},"dk":1,"g":"Mines","p":[4,-5]},"SQUEEKY-ROOM":{"n":"Squeaky Room","s":"under","t":"mine","x":{"n":"BAT-ROOM","e":"MINE-ENTRANCE"},"dk":1,"g":"Mines","p":[3,-5]},"BAT-ROOM":{"n":"Bat Room","s":"under","t":"mine","x":{"s":"SQUEEKY-ROOM","e":"SHAFT-ROOM"},"dk":1,"g":"Mines","p":[3,-6]},"SHAFT-ROOM":{"n":"Shaft Room","s":"under","t":"mine","x":{"n":"SMELLY-ROOM","w":"BAT-ROOM"},"dk":1,"g":"Mines","p":[4,-6]},"SMELLY-ROOM":{"n":"Smelly Room","s":"under","t":"mine","x":{"s":"SHAFT-ROOM","d":"GAS-ROOM"},"dk":1,"g":"Mines","p":[4,-7]},"GAS-ROOM":{"n":"Gas Room","s":"under","t":"mine","x":{"e":"MINE-1","u":"SMELLY-ROOM"},"dk":1,"g":"Mines","p":[5,-7]},"LADDER-TOP":{"n":"Ladder Top","s":"under","t":"mine","x":{"u":"MINE-4","d":"LADDER-BOTTOM"},"dk":1,"g":"Mines","p":[7,-5]},"LADDER-BOTTOM":{"n":"Ladder Bottom","s":"under","t":"mine","x":{"s":"DEAD-END-5","w":"TIMBER-ROOM","u":"LADDER-TOP"},"dk":1,"g":"Mines","p":[7,-4]},"DEAD-END-5":{"n":"Dead End","s":"under","t":"mine","x":{"n":"LADDER-BOTTOM"},"dk":1,"g":"Mines","p":[7,-3]},"TIMBER-ROOM":{"n":"Timber Room","s":"under","t":"mine","x":{"e":"LADDER-BOTTOM","w":"LOWER-SHAFT"},"dk":1,"g":"Mines","p":[6,-4]},"LOWER-SHAFT":{"n":"Drafty Room","s":"under","t":"mine","x":{"s":"MACHINE-ROOM","e":"TIMBER-ROOM","out":"TIMBER-ROOM"},"dk":1,"g":"Mines","p":[6,-5]},"MACHINE-ROOM":{"n":"Machine Room","s":"under","t":"dam","x":{"n":"LOWER-SHAFT"},"dk":1,"g":"Mines","p":[6,-6]},"MINE-1":{"n":"Coal Mine","s":"under","t":"coal","x":{"n":"GAS-ROOM","e":"MINE-1","ne":"MINE-2"},"dk":1,"mz":1,"g":"Mines","p":[6,-7]},"MINE-2":{"n":"Coal Mine","s":"under","t":"coal","x":{"n":"MINE-2","s":"MINE-1","se":"MINE-3"},"dk":1,"mz":1,"g":"Mines","p":[7,-8]},"MINE-3":{"n":"Coal Mine","s":"under","t":"coal","x":{"s":"MINE-3","e":"MINE-2","sw":"MINE-4"},"dk":1,"mz":1,"g":"Mines","p":[8,-7]},"MINE-4":{"n":"Coal Mine","s":"under","t":"coal","x":{"n":"MINE-3","w":"MINE-4","d":"LADDER-TOP"},"dk":1,"mz":1,"g":"Mines","p":[7,-6]},"SLIDE-ROOM":{"n":"Slide Room","s":"under","t":"cave","x":{"n":"MINE-ENTRANCE","e":"COLD-PASSAGE","d":"CELLAR"},"dk":1,"g":"Mines","p":[4,-4]}},"structs":{"house":{"s":"surface","b":[206,212,174,76],"n":"White House","show":["WEST-OF-HOUSE","NORTH-OF-HOUSE","SOUTH-OF-HOUSE","EAST-OF-HOUSE","KITCHEN","LIVING-ROOM"]}}},"2":{"game":"2","title":"Zork II","start":"INSIDE-BARROW","max":400,"sheets":{"main":"Underground","bank":"Bank of Zork"},"rooms":{"INSIDE-BARROW":{"n":"Inside the Barrow","s":"main","t":"stone","x":{"s":"NARROW-TUNNEL"},"p":[0,0]},"NARROW-TUNNEL":{"n":"Narrow Tunnel","s":"main","t":"cave","x":{"n":"INSIDE-BARROW","s":"FOOT-BRIDGE"},"p":[0,1]},"FOOT-BRIDGE":{"n":"Foot Bridge","s":"main","t":"cave","x":{"n":"NARROW-TUNNEL","s":"GREAT-CAVERN"},"p":[0,2]},"GREAT-CAVERN":{"n":"Great Cavern","s":"main","t":"cave","x":{"ne":"FOOT-BRIDGE","sw":"SHALLOW-FORD"},"p":[-1,3]},"SHALLOW-FORD":{"n":"Shallow Ford","s":"main","t":"river","x":{"n":"GREAT-CAVERN","s":"DARK-TUNNEL"},"p":[-1,4]},"DARK-TUNNEL":{"n":"Dark Tunnel","s":"main","t":"cave","x":{"ne":"SHALLOW-FORD","se":"GARDEN-NORTH","sw":"STREAM-PATH"},"dk":1,"p":[-1,5]},"GARDEN-NORTH":{"n":"North End of Garden","s":"main","t":"garden","x":{"n":"DARK-TUNNEL","s":"FORMAL-GARDEN","in":"GAZEBO-ROOM"},"p":[0,6]},"GAZEBO-ROOM":{"n":"Gazebo","s":"main","t":"wood","x":{"out":"GARDEN-NORTH"},"sh":"oct","p":[1,6]},"FORMAL-GARDEN":{"n":"Formal Garden","s":"main","t":"garden","x":{"n":"GARDEN-NORTH","s":"TOPIARY-ROOM","w":"STREAM-PATH"},"p":[0,7]},"TOPIARY-ROOM":{"n":"Topiary","s":"main","t":"garden","x":{"n":"FORMAL-GARDEN","w":"CAROUSEL-ROOM"},"p":[0,8]},"STREAM-PATH":{"n":"Path Near Stream","s":"main","t":"shore","x":{"e":"FORMAL-GARDEN","w":"MARBLE-HALL|!","ne":"DARK-TUNNEL","sw":"CAROUSEL-ROOM"},"dk":1,"p":[-2,6.5]},"MARBLE-HALL":{"n":"Marble Hall","s":"main","t":"vault","x":{"n":"DEEP-FORD","s":"CAROUSEL-ROOM","e":"STREAM-PATH|!"},"dk":1,"p":[-3,6.5]},"DEEP-FORD":{"n":"Deep Ford","s":"main","t":"river","x":{"n":"RAVINE-LEDGE","s":"MARBLE-HALL","u":"RAVINE-LEDGE"},"dk":1,"p":[-3,5.5]},"RAVINE-LEDGE":{"n":"Ledge in Ravine","s":"main","t":"cave","x":{"s":"DEEP-FORD","w":"LEDGE-TUNNEL","u":"TINY-ROOM","d":"DEEP-FORD"},"dk":1,"p":[-3,4.5]},"LEDGE-TUNNEL":{"n":"End of Ledge","s":"main","t":"cave","x":{"n":"DRAGON-ROOM","e":"RAVINE-LEDGE","in":"DRAGON-ROOM"},"dk":1,"p":[-4,4.5]},"DRAGON-ROOM":{"n":"Dragon Room","s":"main","t":"cave","x":{"n":"DRAGON-LAIR","s":"STONE-BRIDGE","e":"LEDGE-TUNNEL","w":"FRESCO-ROOM","in":"DRAGON-LAIR"},"dk":1,"p":[-5,4.5]},"DRAGON-LAIR":{"n":"Dragon's Lair","s":"main","t":"cave","x":{"s":"DRAGON-ROOM","out":"DRAGON-ROOM"},"dk":1,"p":[-5,3.5]},"FRESCO-ROOM":{"n":"Fresco Room","s":"main","t":"hall","x":{"e":"DRAGON-ROOM","w":"BANK-ENTRANCE"},"dk":1,"p":[-6,4.5]},"STONE-BRIDGE":{"n":"Stone Bridge","s":"main","t":"cave","x":{"n":"DRAGON-ROOM","s":"COOL-ROOM"},"dk":1,"p":[-5,5.5]},"COOL-ROOM":{"n":"Cool Room","s":"main","t":"ice","x":{"n":"STONE-BRIDGE","w":"GLACIER-ROOM","se":"CAROUSEL-ROOM"},"dk":1,"p":[-4.5,7]},"GLACIER-ROOM":{"n":"Ice Room","s":"main","t":"ice","x":{"e":"COOL-ROOM","w":"LAVA-ROOM|!","u":"LAVA-TUBE"},"dk":1,"p":[-5.5,7]},"LAVA-TUBE":{"n":"Lava Tube","s":"main","t":"lava","x":{"s":"COBWEBBY-CORRIDOR","u":"VOLCANO-VIEW","d":"GLACIER-ROOM"},"dk":1,"p":[-5.5,8]},"COBWEBBY-CORRIDOR":{"n":"Cobwebby Corridor","s":"main","t":"stone","x":{"n":"LAVA-TUBE","ne":"CAROUSEL-ROOM","sw":"GUARDIAN-ROOM","u":"LAVA-TUBE","d":"GUARDIAN-ROOM","in":"LAVA-TUBE"},"dk":1,"p":[-4,9]},"ROOM-8":{"n":"Room 8","s":"main","t":"stone","x":{"e":"CAROUSEL-ROOM"},"dk":1,"p":[-3,8]},"MENHIR-ROOM":{"n":"Menhir Room","s":"main","t":"stone","x":{"n":"CAROUSEL-ROOM","s":"STAIRWAY-TOP","sw":"KENNEL|!"},"dk":1,"p":[-2,9]},"KENNEL":{"n":"Kennel","s":"main","t":"stone","x":{"ne":"MENHIR-ROOM|door","out":"MENHIR-ROOM|door"},"dk":1,"p":[-3,10]},"STAIRWAY-TOP":{"n":"Stairway","s":"main","t":"stone","x":{"n":"MENHIR-ROOM","d":"DIAMOND-5"},"dk":1,"p":[-2,10]},"DIAMOND-1":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"se":"DIAMOND-5"},"dk":1,"mz":1,"p":[-3,9]},"DIAMOND-2":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"s":"DIAMOND-5","se":"DIAMOND-6","sw":"DIAMOND-4"},"dk":1,"mz":1,"p":[-1,10]},"DIAMOND-3":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"sw":"DIAMOND-5"},"dk":1,"mz":1,"p":[1,8]},"DIAMOND-4":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"e":"DIAMOND-5","ne":"DIAMOND-2","se":"DIAMOND-8"},"dk":1,"mz":1,"p":[-2,11]},"DIAMOND-5":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"n":"DIAMOND-2","s":"DIAMOND-8","e":"DIAMOND-6","w":"DIAMOND-4","ne":"DIAMOND-3","nw":"DIAMOND-1","se":"DIAMOND-9","sw":"DIAMOND-7","u":"STAIRWAY-TOP","d":"CERBERUS-ROOM"},"dk":1,"mz":1,"sh":"oct","p":[-1,11]},"DIAMOND-6":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"w":"DIAMOND-5","nw":"DIAMOND-2","sw":"DIAMOND-8"},"dk":1,"mz":1,"p":[0,11]},"DIAMOND-7":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"ne":"DIAMOND-5"},"dk":1,"mz":1,"p":[-2,12]},"DIAMOND-8":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"n":"DIAMOND-5","ne":"DIAMOND-6","nw":"DIAMOND-4"},"dk":1,"mz":1,"p":[-1,12]},"DIAMOND-9":{"n":"Oddly-angled Room","s":"main","t":"hall","x":{"nw":"DIAMOND-5"},"dk":1,"mz":1,"p":[0,12]},"CERBERUS-ROOM":{"n":"Cerberus Room","s":"main","t":"stone","x":{"e":"CRYPT-ANTEROOM","u":"DIAMOND-5","in":"CRYPT-ANTEROOM"},"dk":1,"p":[0,13]},"CRYPT-ANTEROOM":{"n":"Crypt Anteroom","s":"main","t":"temple","x":{"s":"CRYPT-ROOM|door","w":"CERBERUS-ROOM","in":"CRYPT-ROOM|door"},"dk":1,"p":[1,13]},"CRYPT-ROOM":{"n":"Crypt","s":"main","t":"temple","x":{"n":"CRYPT-ANTEROOM|door","s":"ZORK3|!"},"dk":1,"p":[1,14]},"ZORK3":{"n":"Landing","s":"main","t":"stone","x":{},"p":[1,15]},"GUARDIAN-ROOM":{"n":"Guarded Room","s":"main","t":"magic","x":{"n":"COBWEBBY-CORRIDOR","s":"WIZARDS-WORKSHOP|door","in":"WIZARDS-WORKSHOP|door"},"dk":1,"p":[-4,10]},"WIZARDS-WORKSHOP":{"n":"Wizard's Workshop","s":"main","t":"magic","x":{"n":"GUARDIAN-ROOM|door","s":"TROPHY-ROOM","w":"WORKBENCH-ROOM","out":"GUARDIAN-ROOM|door"},"dk":1,"p":[-4,11]},"WORKBENCH-ROOM":{"n":"Wizard's Workroom","s":"main","t":"magic","x":{"s":"PENTAGRAM-ROOM","e":"WIZARDS-WORKSHOP","w":"AQUARIUM-ROOM"},"p":[-5,11]},"TROPHY-ROOM":{"n":"Trophy Room","s":"main","t":"magic","x":{"n":"WIZARDS-WORKSHOP"},"dk":1,"p":[-4,12]},"PENTAGRAM-ROOM":{"n":"Pentagram Room","s":"main","t":"magic","x":{"n":"WORKBENCH-ROOM"},"sh":"oct","p":[-5,12]},"AQUARIUM-ROOM":{"n":"Aquarium Room","s":"main","t":"magic","x":{"s":"WIZARDS-QUARTERS","e":"WORKBENCH-ROOM","in":"IN-AQUARIUM"},"p":[-6,11]},"IN-AQUARIUM":{"n":"Murky Room","s":"main","t":"lake","x":{"out":"AQUARIUM-ROOM"},"p":[-7,11]},"WIZARDS-QUARTERS":{"n":"Wizard's Quarters","s":"main","t":"magic","x":{"n":"AQUARIUM-ROOM"},"dk":1,"p":[-6,12]},"CAROUSEL-ROOM":{"n":"Carousel Room","s":"main","t":"magic","x":{"n":"MARBLE-HALL","s":"MENHIR-ROOM","e":"TOPIARY-ROOM","w":"ROOM-8","ne":"STREAM-PATH","nw":"COOL-ROOM","se":"RIDDLE-ROOM","sw":"COBWEBBY-CORRIDOR"},"dk":1,"sh":"round","p":[-2,8]},"RIDDLE-ROOM":{"n":"Riddle Room","s":"main","t":"stone","x":{"e":"PEARL-ROOM|door","nw":"CAROUSEL-ROOM","d":"CAROUSEL-ROOM"},"dk":1,"p":[-1,9]},"PEARL-ROOM":{"n":"Pearl Room","s":"main","t":"stone","x":{"e":"WELL-BOTTOM","w":"RIDDLE-ROOM"},"dk":1,"p":[0,9.5]},"VOLCANO-BOTTOM":{"n":"Volcano Bottom","s":"main","t":"lava","x":{"n":"LAVA-ROOM","u":"VAIR-1"},"dk":1,"p":[-6.5,8]},"VAIR-1":{"n":"Volcano Core","s":"main","t":"air","x":{"u":"VAIR-2","d":"VOLCANO-BOTTOM"},"p":[-8,8]},"VAIR-2":{"n":"Volcano Near Small Ledge","s":"main","t":"air","x":{"w":"LEDGE-1","u":"VAIR-3","d":"VAIR-1","land":"LEDGE-1"},"p":[-8,7]},"VAIR-3":{"n":"Volcano by Viewing Ledge","s":"main","t":"air","x":{"w":"VOLCANO-VIEW|!","u":"VAIR-4","d":"VAIR-2"},"p":[-8,6]},"VAIR-4":{"n":"Volcano Near Wide Ledge","s":"main","t":"air","x":{"w":"LEDGE-2","d":"VAIR-3","land":"LEDGE-2"},"p":[-8,5]},"LEDGE-1":{"n":"Narrow Ledge","s":"main","t":"lava","x":{"s":"LIBRARY","w":"VOLCANO-BOTTOM|!"},"dk":1,"p":[-9,7]},"LIBRARY":{"n":"Library","s":"main","t":"wood","x":{"n":"LEDGE-1","out":"LEDGE-1"},"dk":1,"p":[-9,8]},"VOLCANO-VIEW":{"n":"Volcano View","s":"main","t":"lava","x":{"e":"LAVA-TUBE"},"dk":1,"p":[-6.5,9.5]},"LEDGE-2":{"n":"Wide Ledge","s":"main","t":"lava","x":{"s":"SAFE-ROOM","w":"VOLCANO-BOTTOM|!"},"dk":1,"p":[-9,5]},"SAFE-ROOM":{"n":"Dusty Room","s":"main","t":"stone","x":{"n":"LEDGE-2"},"p":[-9,6]},"LAVA-ROOM":{"n":"Lava Room","s":"main","t":"lava","x":{"s":"VOLCANO-BOTTOM","e":"GLACIER-ROOM"},"dk":1,"p":[-6.5,7]},"MAGNET-ROOM":{"n":"Low Room","s":"main","t":"dam","x":{"e":"MACHINE-ROOM","se":"TEA-ROOM","out":"TEA-ROOM"},"p":[2,9.5]},"MACHINE-ROOM":{"n":"Machine Room","s":"main","t":"dam","x":{"s":"CAGE-ROOM","w":"MAGNET-ROOM"},"p":[3,9.5]},"CAGE-ROOM":{"n":"Dingy Closet","s":"main","t":"stone","x":{"n":"MACHINE-ROOM","out":"MACHINE-ROOM"},"p":[3,10.5]},"WELL-TOP":{"n":"Top of Well","s":"main","t":"hall","x":{"e":"TEA-ROOM","d":"WELL-BOTTOM"},"dk":1,"sh":"round","p":[1,10.5]},"WELL-BOTTOM":{"n":"Circular Room","s":"main","t":"hall","x":{"w":"PEARL-ROOM","u":"WELL-TOP"},"dk":1,"sh":"round","p":[1,9.5]},"TEA-ROOM":{"n":"Tea Room","s":"main","t":"wood","x":{"e":"POSTS-ROOM|!","w":"WELL-TOP","nw":"MAGNET-ROOM"},"p":[2,10.5]},"POSTS-ROOM":{"n":"Posts Room","s":"main","t":"wood","x":{"e":"POOL-ROOM","w":"TEA-ROOM"},"p":[2.5,11.5]},"POOL-ROOM":{"n":"Pool Room","s":"main","t":"wood","x":{"w":"POSTS-ROOM","out":"POSTS-ROOM"},"dk":1,"p":[3.5,11.5]},"BANK-ENTRANCE":{"n":"Bank Entrance","s":"main","t":"vault","x":{"e":"FRESCO-ROOM","ne":"TELLER-EAST","nw":"TELLER-WEST"},"dk":1,"p":[-7,4.5]},"TELLER-WEST":{"n":"West Teller's Room","s":"main","t":"vault","x":{"n":"VIEWING-WEST","s":"BANK-ENTRANCE","w":"DEPOSITORY"},"dk":1,"p":[-8,3.5]},"TELLER-EAST":{"n":"East Teller's Room","s":"main","t":"vault","x":{"n":"VIEWING-EAST","s":"BANK-ENTRANCE","e":"DEPOSITORY"},"dk":1,"p":[-6,3.5]},"VIEWING-WEST":{"n":"West Viewing Room","s":"main","t":"vault","x":{"s":"BANK-ENTRANCE"},"dk":1,"p":[-8,2.5]},"VIEWING-EAST":{"n":"East Viewing Room","s":"main","t":"vault","x":{"s":"BANK-ENTRANCE"},"dk":1,"p":[-6,2.5]},"SMALL-ROOM":{"n":"Small Room","s":"main","t":"vault","x":{},"dk":1,"p":[-5,2.5]},"VAULT":{"n":"Vault","s":"main","t":"vault","x":{},"dk":1,"p":[-4,2.5]},"DEPOSITORY":{"n":"Safety Depository","s":"main","t":"vault","x":{"s":"OFFICE","e":"TELLER-EAST","w":"TELLER-WEST"},"p":[-4,3.5]},"OFFICE":{"n":"Chairman's Office","s":"main","t":"wood","x":{"n":"DEPOSITORY"},"dk":1,"p":[-4,5.5]},"DREARY-ROOM":{"n":"Dreary Room","s":"main","t":"stone","x":{"s":"TINY-ROOM|door","out":"TINY-ROOM|door"},"p":[-3,2.5]},"TINY-ROOM":{"n":"Tiny Room","s":"main","t":"stone","x":{"n":"DREARY-ROOM|door","d":"RAVINE-LEDGE","in":"DREARY-ROOM|door"},"dk":1,"p":[-3,3.5]}},"alias":{"IN-CAGE":"CAGE-ROOM"}},"3":{"game":"3","title":"Zork III","start":"ZORK2-STAIR","max":7,"sheets":{"main":"Underground"},"rooms":{"CP-ANTE":{"n":"Royal Puzzle Entrance","s":"main","t":"puzzle","x":{"n":"MUSEUM-ENTRANCE","w":"CP-OUT","u":"MUSEUM-ENTRANCE","d":"CP"},"p":[3,5.5]},"CP-OUT":{"n":"Side Room","s":"main","t":"puzzle","x":{"n":"CP-ANTE","e":"CP|door!","u":"CP-ANTE"},"p":[2,5.5]},"CP":{"n":"Room in a Puzzle","s":"main","t":"puzzle","x":{"u":"CP-ANTE"},"sh":"rect","p":[3,6.5],"z":[2,2]},"MRD":{"n":"Hallway","s":"main","t":"hall","x":{"n":"FRONT-DOOR","s":"MRG","ne":"FRONT-DOOR","nw":"FRONT-DOOR"},"p":[2,-6.5]},"MRG":{"n":"Hallway","s":"main","t":"hall","x":{"n":"MRD","s":"MRC"},"p":[2,-5.5]},"MRC":{"n":"Hallway","s":"main","t":"hall","x":{"n":"MRG","s":"MRB"},"p":[2,-4.5]},"MRB":{"n":"Hallway","s":"main","t":"hall","x":{"n":"MRC","s":"MRA"},"p":[2,-3.5]},"MRA":{"n":"Hallway","s":"main","t":"hall","x":{"n":"MRB","s":"MREYE"},"p":[2,-2.5]},"MRDE":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"FRONT-DOOR","s":"MRG"},"p":[3,-6.5]},"MRDW":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"FRONT-DOOR","s":"MRG"},"p":[1,-6.5]},"MRGE":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRD","s":"MRC"},"p":[3,-5.5]},"MRGW":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRD","s":"MRC"},"p":[1,-5.5]},"MRCE":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRG","s":"MRB"},"p":[3,-4.5]},"MRCW":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRG","s":"MRB"},"p":[1,-4.5]},"MRBE":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRC","s":"MRA"},"p":[3,-3.5]},"MRBW":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRC","s":"MRA"},"p":[1,-3.5]},"MRAE":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRB","s":"MREYE"},"p":[3,-2.5]},"MRAW":{"n":"Narrow Room","s":"main","t":"hall","x":{"n":"MRB","s":"MREYE"},"p":[1,-2.5]},"IN-MIRROR":{"n":"Inside Mirror","s":"main","t":"magic","x":{},"p":[4,-4.5]},"MR-ANTE":{"n":"Button Room","s":"main","t":"stone","x":{"n":"MREYE","s":"MSTAIRS|!","u":"MSTAIRS|!"},"p":[2,-0.5]},"MREYE":{"n":"Beam Room","s":"main","t":"hall","x":{"n":"MRA","s":"MR-ANTE"},"p":[2,-1.5]},"MSTAIRS":{"n":"Engravings Room","s":"main","t":"cave","x":{"n":"MR-ANTE|!","se":"DEAD-END","sw":"DAMP-PASSAGE","d":"MR-ANTE|!"},"dk":1,"p":[2,0.5]},"DEAD-END":{"n":"Dead End","s":"main","t":"cave","x":{"w":"DAMP-PASSAGE","nw":"MSTAIRS"},"dk":1,"p":[2,1.5]},"DAMP-PASSAGE":{"n":"Damp Passage","s":"main","t":"cave","x":{"e":"DEAD-END","w":"JUNCTION","ne":"MSTAIRS"},"dk":1,"p":[1,1]},"EAST-CORRIDOR":{"n":"East Corridor","s":"main","t":"stone","x":{"n":"NORTH-CORRIDOR","s":"SOUTH-CORRIDOR"},"p":[3,-10.5]},"WEST-CORRIDOR":{"n":"West Corridor","s":"main","t":"stone","x":{"n":"NORTH-CORRIDOR","s":"SOUTH-CORRIDOR"},"p":[1,-10.5]},"SOUTH-CORRIDOR":{"n":"South Corridor","s":"main","t":"stone","x":{"n":"CELL|door!","s":"BEHIND-DOOR","e":"EAST-CORRIDOR","w":"WEST-CORRIDOR"},"p":[2,-9.5]},"BEHIND-DOOR":{"n":"Narrow Corridor","s":"main","t":"stone","x":{"n":"SOUTH-CORRIDOR","s":"FRONT-DOOR|door"},"p":[2,-8.5]},"FRONT-DOOR":{"n":"Dungeon Entrance","s":"main","t":"stone","x":{"n":"BEHIND-DOOR|door","s":"MRD","se":"MRDE","sw":"MRDW"},"p":[2,-7.5]},"NORTH-CORRIDOR":{"n":"North Corridor","s":"main","t":"stone","x":{"n":"PARAPET","s":"CELL|door","e":"EAST-CORRIDOR","w":"WEST-CORRIDOR"},"p":[2,-11.5]},"PARAPET":{"n":"Parapet","s":"main","t":"stone","x":{"s":"NORTH-CORRIDOR"},"sh":"rect","p":[2,-12.5]},"CELL":{"n":"Prison Cell","s":"main","t":"stone","x":{"n":"NORTH-CORRIDOR|door","s":"NIRVANA|door!","out":"NORTH-CORRIDOR|door"},"p":[2,-10.5]},"NIRVANA":{"n":"Treasury of Zork","s":"main","t":"vault","x":{},"p":[4,-9.5]},"TIGHT-SQUEEZE":{"n":"Tight Squeeze","s":"main","t":"cave","x":{"e":"ROCKY-ROOM","w":"CREEPY-CRAWL"},"dk":1,"p":[1,2.5]},"ROCKY-ROOM":{"n":"Crystal Grotto","s":"main","t":"crystal","x":{"s":"WIDE-HALL","w":"TIGHT-SQUEEZE"},"p":[2,2.5]},"WIDE-HALL":{"n":"Royal Hall","s":"main","t":"hall","x":{"n":"ROCKY-ROOM","s":"MUSEUM-ANTE"},"dk":1,"p":[2,3.5]},"MUSEUM-ANTE":{"n":"Great Door","s":"main","t":"hall","x":{"n":"WIDE-HALL","e":"MUSEUM-ENTRANCE|!"},"dk":1,"p":[2,4.5]},"MUSEUM-ENTRANCE":{"n":"Museum Entrance","s":"main","t":"hall","x":{"n":"TECH-MUSEUM|door","s":"CP-ANTE","e":"JEWEL-ROOM|door","w":"MUSEUM-ANTE|!","d":"CP-ANTE"},"p":[3,4.5]},"JEWEL-ROOM":{"n":"Jewel Room","s":"main","t":"vault","x":{"w":"MUSEUM-ENTRANCE|door","out":"MUSEUM-ENTRANCE|door"},"p":[4,4.5]},"TECH-MUSEUM":{"n":"Technology Museum","s":"main","t":"dam","x":{"s":"MUSEUM-ENTRANCE|door","out":"MUSEUM-ENTRANCE|door"},"p":[3,3.5]},"CREEPY-CRAWL":{"n":"Creepy Crawl","s":"main","t":"cave","x":{"n":"JUNCTION","s":"FOGGY-ROOM","e":"TIGHT-SQUEEZE","sw":"SHADOW-1"},"dk":1,"p":[0,2]},"SHADOW-1":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"s":"SHADOW-5","e":"CREEPY-CRAWL","w":"SHADOW-3","nw":"SHADOW-2","se":"FOGGY-ROOM","sw":"SHADOW-4"},"dk":1,"mz":1,"p":[-1,3]},"SHADOW-2":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"CLEARING","s":"SHADOW-3","e":"SHADOW-1","w":"SHADOW-8","se":"SHADOW-1","sw":"SHADOW-7"},"dk":1,"mz":1,"p":[-2,2]},"SHADOW-3":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"SHADOW-2","s":"SHADOW-4","e":"SHADOW-1","w":"SHADOW-7","ne":"SHADOW-1","nw":"SHADOW-8","se":"SHADOW-1","sw":"SHADOW-6"},"dk":1,"mz":1,"p":[-2,3]},"SHADOW-4":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"SHADOW-3","s":"SHADOW-5","e":"SHADOW-1","w":"SHADOW-6","ne":"SHADOW-1","nw":"SHADOW-7","se":"SHADOW-5"},"dk":1,"mz":1,"p":[-2,4]},"SHADOW-5":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"SHADOW-4","ne":"SHADOW-1","nw":"SHADOW-6"},"dk":1,"mz":1,"p":[-1,4]},"SHADOW-6":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"SHADOW-7","e":"SHADOW-4","w":"FLATHEAD-OCEAN","ne":"SHADOW-3","nw":"FLATHEAD-OCEAN","se":"SHADOW-5","d":"FLATHEAD-OCEAN"},"dk":1,"mz":1,"p":[-3,4]},"SHADOW-7":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"SHADOW-8","s":"SHADOW-6","e":"SHADOW-3","w":"FLATHEAD-OCEAN","ne":"SHADOW-2","nw":"FLATHEAD-OCEAN","se":"SHADOW-4","sw":"FLATHEAD-OCEAN","d":"FLATHEAD-OCEAN"},"dk":1,"mz":1,"p":[-3,3]},"SHADOW-8":{"n":"Land of Shadow","s":"main","t":"shadow","x":{"n":"CLIFF","s":"SHADOW-7","e":"SHADOW-2","w":"FLATHEAD-OCEAN","se":"SHADOW-3","sw":"FLATHEAD-OCEAN","d":"FLATHEAD-OCEAN"},"dk":1,"mz":1,"p":[-3,2]},"FLATHEAD-OCEAN":{"n":"Flathead Ocean","s":"main","t":"lake","x":{"n":"CLIFF-BASE","e":"SHADOW-7","ne":"SHADOW-8","se":"SHADOW-6"},"p":[-4,2]},"ZORK2-STAIR":{"n":"Endless Stair","s":"main","t":"stone","x":{"s":"JUNCTION"},"p":[0,0]},"JUNCTION":{"n":"Junction","s":"main","t":"cave","x":{"n":"ZORK2-STAIR","s":"CREEPY-CRAWL","e":"DAMP-PASSAGE","w":"CLEARING"},"dk":1,"p":[0,1]},"CLEARING":{"n":"Barren Area","s":"main","t":"barren","x":{"e":"JUNCTION","w":"CLIFF","nw":"SLOPE","sw":"SHADOW-2"},"dk":1,"p":[-1,1]},"SLOPE":{"n":"Hairpin Loop","s":"main","t":"barren","x":{"se":"CLEARING","sw":"CLIFF-BASE","u":"CLEARING","d":"CLIFF-BASE"},"dk":1,"p":[-2,0]},"CLIFF-BASE":{"n":"Cliff Base","s":"main","t":"canyon","x":{"s":"FLATHEAD-OCEAN","ne":"SLOPE"},"p":[-3,0]},"CLIFF":{"n":"Cliff","s":"main","t":"canyon","x":{"e":"CLEARING","sw":"SHADOW-8","d":"CLIFF-LEDGE"},"p":[-2,1]},"CLIFF-LEDGE":{"n":"Cliff Ledge","s":"main","t":"canyon","x":{"d":"CLIFF-BASE"},"p":[-3,1]},"FOGGY-ROOM":{"n":"Foggy Room","s":"main","t":"mist","x":{"n":"CREEPY-CRAWL","s":"LAKE-SHORE","w":"SHADOW-1"},"dk":1,"p":[0,3]},"LAKE-SHORE":{"n":"Lake Shore","s":"main","t":"beach","x":{"n":"FOGGY-ROOM","se":"AQ-VIEW","d":"AQ-VIEW"},"p":[0,4]},"AQ-VIEW":{"n":"Aqueduct View","s":"main","t":"canyon","x":{"nw":"LAKE-SHORE","u":"LAKE-SHORE"},"p":[1,5]},"ON-LAKE":{"n":"On the Lake","s":"main","t":"lake","x":{"n":"LAKE-SHORE","s":"SOUTH-SHORE","w":"FAR-SHORE","nw":"FAR-SHORE","sw":"SOUTH-SHORE","d":"IN-LAKE"},"p":[-1,5]},"IN-LAKE":{"n":"Underwater","s":"main","t":"lake","x":{"n":"IN-LAKE","s":"IN-LAKE","e":"IN-LAKE","w":"IN-LAKE","ne":"IN-LAKE","nw":"IN-LAKE","se":"IN-LAKE","sw":"IN-LAKE","u":"ON-LAKE"},"p":[0,6]},"FAR-SHORE":{"n":"Western Shore","s":"main","t":"beach","x":{"s":"VIEW-ROOM"},"p":[-2,5]},"VIEW-ROOM":{"n":"Scenic Vista","s":"main","t":"stone","x":{"n":"FAR-SHORE"},"p":[-2,6]},"SOUTH-SHORE":{"n":"Southern Shore","s":"main","t":"beach","x":{"s":"DARK-1","u":"DARK-1"},"p":[-1,6]},"DARK-1":{"n":"Dark Place","s":"main","t":"cave","x":{"n":"SOUTH-SHORE","s":"DARK-2","u":"DARK-2","d":"SOUTH-SHORE"},"dk":1,"mz":1,"p":[-1,7]},"DARK-2":{"n":"Dark Place","s":"main","t":"cave","x":{"n":"DARK-1","e":"KEY-ROOM","u":"KEY-ROOM","d":"DARK-1"},"dk":1,"mz":1,"p":[-1,8]},"KEY-ROOM":{"n":"Key Room","s":"main","t":"stone","x":{"w":"DARK-2","d":"AQ-1|grate!"},"p":[0,8]},"AQ-1":{"n":"Aqueduct","s":"main","t":"hall","x":{"n":"AQ-2"},"p":[1,8]},"AQ-2":{"n":"High Arch","s":"main","t":"hall","x":{"n":"AQ-3|!","s":"AQ-1"},"p":[1,7]},"AQ-3":{"n":"Water Slide","s":"main","t":"hall","x":{"n":"DAMP-PASSAGE","s":"AQ-2|!","d":"DAMP-PASSAGE"},"p":[1,6]}},"alias":{"MID-CP-ANTE":"CP-ANTE","MID-CP-OUT":"CP-OUT","MID-MUSEUM-ENTRANCE":"MUSEUM-ENTRANCE","MID-JEWEL-ROOM":"JEWEL-ROOM","MID-TECH-MUSEUM":"TECH-MUSEUM","OLD-TECH-MUSEUM":"TECH-MUSEUM","OLD-JEWEL-ROOM":"JEWEL-ROOM","OLD-MUSEUM-ENTRANCE":"MUSEUM-ENTRANCE","PRISON-CELL":"CELL","GOOD-CELL":"CELL"}}};
const K = {}; for (const g in A) K[g] = Object.keys(A[g].rooms);
let font;
function loadFont() {
  if (font || typeof FontFace === 'undefined') return;
  font = ['normal', 'italic'].map(s => { const f = new FontFace('IM Fell English', 'url(https://cdn.jsdelivr.net/npm/@fontsource/im-fell-english@5.3.1/files/im-fell-english-latin-400-' + s + '.woff2)', {style: s}); document.fonts.add(f); return f.load().catch(() => {}); });
}
// s: {g, h, v, b?, f?, t?, s?, e?, L?: light on, z?, sh?, I?: inventory [name | [name, lit, treasure]], w?: [load, max]}  rooms are 2-char base36 indexes into K[g]
export function decode(s) {
  const k = K[s.g], r = c => k[parseInt(c, 36)], list = x => (x || '').match(/../g) || [];
  const rd = x => r(x.slice(0, 2)) + ':' + x.slice(2);
  return {here: r(s.h), visited: list(s.v).map(r), blind: list(s.b).map(r), found: (s.f || []).map(rd), trav: (s.t || []).map(x => rd(x) + '>'),
    seen: Object.fromEntries(Object.entries(s.s || {}).map(([i, v]) => [r(i), v.split('|')])),
    exam: s.e === undefined ? undefined : s.e.split('|').filter(Boolean), light: !!s.L};
}
export const src = '614f2ab8b847';
export default function (id, s) {
  loadFont();
  if (s.h !== undefined) { const r = Z.render(A[s.g], decode(s), {zoom: s.z || 'player', sheet: s.sh, idp: id + 'm'}); document.getElementById(id).innerHTML = r.svg + Z.renderLegend(r.legend, {idp: id + 'l'}).svg; }
  if (s.I) document.getElementById(id + 'i').innerHTML = Z.renderInv({items: s.I.map(t => typeof t === 'string' ? {n: t} : {n: t[0], lt: t[1], tr: t[2]}), load: s.w}, {idp: id + 'n'}).svg;
}
