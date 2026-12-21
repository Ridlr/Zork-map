# Zork map renderer

Procedural ink-on-parchment maps for Zork I, II and III. Node 18+, no dependencies.

| File | What |
|---|---|
| `zork.js` | CLI: keeps `state.json`, prints widgets, writes `save.html` |
| `zmap.js` | Renderer (Node + browser). `render(atlas, gameState, {zoom, sheet})` → `{svg, view, sheet}` |
| `atlas.json` | Room graph and layout for all 3 games (262 rooms) |
| `items.json` | Takeable items: weight, light source, starting room (CLI only) |
| `save_template.html` | Save page template (zoom/pan map, inventory, achievements, journal, dice, rules) |
| `philosophy.md` | How the game is run; embedded in every save (kept out of git) |
| `dist/zw.js` | Browser bundle (renderer + atlas) served by jsDelivr |
| `cdn.json` | Pinned bundle URL + source hash (not in git) |
| `samples/` | Fictional demo renders + Zork I start render |
| `tests/` | `node --test tests/*.test.js` (CLI, renderer, stale bundle; about 2 s) |
| `tools/` | `build_cdn.js` (bundle; `--check` fails if stale), `test_legend.js` (legend audit), `parse_items.py` (items.json), atlas rebuild: `parse_zil.py` → `zil_rooms.json` → `build_atlas.py` |

## Turn flow (coordinator)

0. The save artifact is the source of truth. Save its HTML to a file and run `node zork.js check <file>`: it compares revisions (every state change bumps `rev`). If the save is newer, or `state.json` is missing: `node zork.js restore <file>`. Restore refuses to go back to an older revision unless `--force`.
1. Update state with the commands below. Chance events: `node zork.js roll ...`, never invented. Room ids: `node zork.js rooms <text>`.
2. Map changed: `node zork.js widget`. Inventory changed: `node zork.js widget --inv` (map + inventory panel). INV command: `node zork.js inv`. Paste the output as `widget_code` into `show_widget`.
3. `node zork.js save`, then publish `save.html` with `publish_files` (private artifact). Republish to the same slug with `base_version` each turn; version history = save slots. Publish from this folder's path; `publish_files` refuses `/tmp`.

`state.json` and `save.html` live next to `zork.js`, so this folder is the mirror.

## Commands

```
new <1|2|3> [--reset]        start a game (keeps other games unless --reset)
game <1|2|3>                 switch active game
go <dir> [ROOM] [--dark]     move; ROOM for special exits; --dark = entered without light
at ROOM [--dark]             teleport (carousel, magnet room, prayer, etc.)
                             go/at clear darkness for the room unless --dark or --keepdark
dark | lit                   current room seen only in darkness / now lit
see [ROOM] item...           items/creatures the player has seen (icons appear, with a yellow ?)
exam item...                 player examined/opened/used it: removes the ?
unsee [ROOM] item...         remove from room
take | drop | lose item...   inventory (lose = eaten, stolen, destroyed); take also clears the ? and removes it from this room only
pin [name [ID]]              which game item a carried name means (take pins it from context: here, visited rooms,
                             items that exist from the start). No args: re-resolve all carried names. With ID: set it
light item [on|off]          light source state
treasure item...             gold star in Valuables; only after the game revealed its value
found <dir|ROOM:dir>         reveal a secret exit (and its way back)
score N | moves N            set; also --score N --moves N on any command
roll d20 | 2d6+1 | 1-100 ["why"]   crypto RNG; result printed and logged in the save
restore <save.html> [--force] rebuild state.json from a save file (refuses an older revision)
check <save.html>            compare revisions: same / state newer / save newer (exit 3)
log "text"                   journal entry
ach "Title" "desc"           achievement
branch start "Title"         begin a fracture (copy of current game)
branch rewind "what happened" discard the fracture, restore, record it as an achievement
widget [player|region|world] [--sheet S] [--inv] [--inline]   chat widget (CDN loader or inline SVG + stats line)
inv                          inventory panel only
svg [zoom] [--sheet S]       bare SVG
save                         write save.html
show                         coordinator view: room, exits WITH targets, seen items
rooms [text] [--game G]      search room ids
help                         this list
```

Unknown commands, unknown options and bad values (non-numbers, missing items, exits that don't exist, dropping what isn't carried) fail with exit 1 and change nothing. Options also accept `--name=value`.

Item names: type what the game calls it. When a name fits several game items (two baskets), `take` prints the candidates; pick with `pin "name" ID`.

Env overrides: `ZORK_STATE`, `ZORK_SAVE`, `ZORK_ATLAS`.

## Rules the renderer enforces

- A legend under the map lists exactly the marks drawn on that map (markers, decorations, dark-room marks, object icons). Every mark is drawn through one registry (`GL` in zmap.js) that records its legend entry, so the two can't drift. Terrain, walls and room names are not legend marks.
- `node tools/test_legend.js` renders every room in five states and three zooms and fails if anything is drawn without a legend entry, or listed without being drawn. Run it after any renderer change.
- Only visited rooms are drawn; everything else is black fog.
- Exits to unexplored places: gold triangles, up/down labeled. Between explored rooms every known exit is a passage (stairs if it goes up or down). Doors, windows, grates, trap doors drawn as glyphs. Boarded/nailed doors shown with no marker.
- Secret exits (`|kind!` in atlas) hidden until `found` (`go` through one marks it found).
- Maze rooms show only exits the player has tried.
- Dark rooms entered with `--dark` show as "Darkness" with no detail.
- A carried light that is on (`light item on`) draws a warm glow around the player marker.
- One-way passages: red chevrons. Long links: dotted route.
- The white house is one structure; rooms inside appear as entered.

## Fractures

`branch start` snapshots the current game. Play on normally. `branch rewind` restores the snapshot: inventory, rooms and journal from the branch vanish. Only the achievement remains. Widget stats show "fracture" while a branch is active.

## CDN mode

`widget` prints a ~0.6 KB loader (compact state + import of `dist/zw.js` from jsDelivr, pinned to a commit) when `cdn.json` matches the local `zmap.js` + `atlas.json`. Otherwise it prints the full inline SVG (2-7k tokens) and says why on stderr. `--inline` forces the full SVG.

After changing `zmap.js` or `atlas.json`:
1. `node --test tests/*.test.js` and `node tools/test_legend.js`, then `node tools/build_cdn.js` (prints the source hash)
2. commit + push to the repo
3. `cdn.json`: `{"url":"https://cdn.jsdelivr.net/gh/<owner>/zork-map@<commit sha>/dist/zw.js","src":"<hash>"}`

Never pin to a branch: jsDelivr caches branches for days.

## Limits

- Royal Puzzle interior and mirror-box position are not modeled.
- Random exits (carousel, magnet room) need `at ROOM`.
- Item weights match by name against the game's items; use the game's own item names. Unknown items weigh 5. Load limit is 100 (the game lowers it when wounded).

## Credits

All art is procedural SVG; no third-party assets. Room data derived from Infocom source at github.com/historicalsource/zork1, zork2, zork3 (MIT License, Copyright (c) 2025 Microsoft; see `tools/LICENSE-zork.txt`).
