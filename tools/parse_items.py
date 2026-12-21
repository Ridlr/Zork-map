#!/usr/bin/env python3
"""parse_items.py [zsrc dir] - takeable objects from Infocom ZIL -> ../items.json (names, words, size, light source)."""
import os, re, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/zsrc'
FILES = {'1': ['zork1/1dungeon.zil'], '2': ['zork2/2dungeon.zil'], '3': ['zork3/3dungeon.zil', 'zork3/3actions.zil']}
def objects(txt):
    for m in re.finditer(r'^<OBJECT\s+([A-Z0-9\-?]+)(.*?)^\s*$', txt + '\n\n', re.S | re.M):
        yield m.group(1), m.group(2)
def prop(body, name):
    m = re.search(r'\(' + name + r'\s+([^)]*)\)', body); return m.group(1).split() if m else []
out = {}
for g, fs in FILES.items():
    items = {}
    for f in fs:
        for oid, body in objects(open(os.path.join(SRC, f), encoding='latin-1').read()):
            flags = prop(body, 'FLAGS')
            if 'TAKEBIT' not in flags and 'TRYTAKEBIT' not in flags: continue
            d = re.search(r'\(DESC\s+"([^"]*)"\)', body)
            sz = prop(body, 'SIZE')
            items[oid] = {'n': d.group(1) if d else oid.lower(), 'w': [w.lower() for w in prop(body, 'SYNONYM') + prop(body, 'ADJECTIVE')],
                          'sz': int(sz[0]) if sz and sz[0].isdigit() else 5, **({'lt': 1} if 'LIGHTBIT' in flags else {})}
    out[g] = items
json.dump({'load': 100, 'games': out}, open(os.path.join(HERE, '..', 'items.json'), 'w'), separators=(',', ':'))
print({g: len(v) for g, v in out.items()})
