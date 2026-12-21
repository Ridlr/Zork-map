"""Build atlas.json for Zork I-III from parsed ZIL rooms + hand-made layout data."""
import json, math, re, collections
import os; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'atlas.json') if os.path.basename(HERE) == 'tools' else os.path.join(HERE, 'atlas.json')
Z = json.load(open(os.path.join(HERE, 'zil_rooms.json')))
VEC = {'n':(0,-1),'s':(0,1),'e':(1,0),'w':(-1,0),'ne':(1,-1),'nw':(-1,-1),'se':(1,1),'sw':(-1,1)}
ORDER = ['n','s','e','w','ne','nw','se','sw','u','d','in','out','land']

def terr(rules, rid, default):
    for pat, t in rules:
        if re.fullmatch(pat, rid): return t
    return default

G = {}
# ---------------------------------------------------------------- ZORK I
G['1'] = dict(
  title='Zork I', start='WEST-OF-HOUSE', maxscore=350,
  sheets={'surface':'Surface','under':'Great Underground Empire','attic':'Attic'},
  surface=['WEST-OF-HOUSE','NORTH-OF-HOUSE','SOUTH-OF-HOUSE','EAST-OF-HOUSE','STONE-BARROW','FOREST-1','FOREST-2','FOREST-3','MOUNTAINS','PATH','UP-A-TREE','GRATING-CLEARING','CLEARING','KITCHEN','LIVING-ROOM','CANYON-VIEW','CLIFF-MIDDLE','CANYON-BOTTOM','END-OF-RAINBOW','ON-RAINBOW','ARAGAIN-FALLS'],
  sheet_over={'ATTIC':'attic'},
  terrain=[(r'.*-OF-HOUSE','grass'),(r'FOREST-\d|MOUNTAINS|PATH|UP-A-TREE','forest'),(r'.*CLEARING','clearing'),
           (r'KITCHEN|LIVING-ROOM|ATTIC','house'),(r'CANYON-.*|CLIFF-MIDDLE|END-OF-RAINBOW','canyon'),(r'ON-RAINBOW','air'),
           (r'ARAGAIN-FALLS|RIVER-\d|IN-STREAM','river'),(r'STONE-BARROW|CELLAR|TROLL-ROOM|STUDIO|GRATING-ROOM|CYCLOPS-ROOM|STRANGE-PASSAGE|EW-PASSAGE|NS-PASSAGE','stone'),
           (r'ROUND-ROOM|DOME-ROOM','hall'),(r'GALLERY|MIRROR-ROOM-\d','hall'),(r'MAZE-\d+|DEAD-END-[1-4]','maze'),(r'TREASURE-ROOM','vault'),
           (r'RESERVOIR','lake'),(r'RESERVOIR-(SOUTH|NORTH)|DAM-BASE|WHITE-CLIFFS-.*|SHORE|SANDY-BEACH','shore'),
           (r'ATLANTIS-ROOM|EGYPT-ROOM|TORCH-ROOM|NORTH-TEMPLE|SOUTH-TEMPLE','temple'),(r'DAM-ROOM|DAM-LOBBY|MAINTENANCE-ROOM|MACHINE-ROOM','dam'),
           (r'ENTRANCE-TO-HADES|LAND-OF-LIVING-DEAD','mist'),(r'MINE-\d','coal'),
           (r'MINE-ENTRANCE|SQUEEKY-ROOM|BAT-ROOM|SHAFT-ROOM|SMELLY-ROOM|GAS-ROOM|LADDER-.*|DEAD-END-5|TIMBER-ROOM|LOWER-SHAFT','mine')],
  tdefault='cave',
  shape={'ROUND-ROOM':'round','DOME-ROOM':'round','LOUD-ROOM':'cave','EW-PASSAGE':'rect','NS-PASSAGE':'rect'},
  maze=r'MAZE-\d+|DEAD-END-[1-4]|MINE-\d',
  # exit overrides: room -> dir -> "TARGET|kind" ('!' = secret until found, 'never' hides it)
  ex={
    'LIVING-ROOM':{'d':'CELLAR|trap!','w':'STRANGE-PASSAGE|door!'},
    'CELLAR':{'u':'LIVING-ROOM|trap'},
    'GRATING-CLEARING':{'d':'GRATING-ROOM|grate!'},
    'GRATING-ROOM':{'u':'GRATING-CLEARING|grate'},
    'WEST-OF-HOUSE':{'sw':'STONE-BARROW|!','in':'STONE-BARROW|!'},
    'KITCHEN':{'d':'STUDIO|never','e':'EAST-OF-HOUSE|window','out':'EAST-OF-HOUSE|window'},
    'EAST-OF-HOUSE':{'w':'KITCHEN|window','in':'KITCHEN|window'},
    'STUDIO':{'u':'KITCHEN'},
    'CYCLOPS-ROOM':{'e':'STRANGE-PASSAGE|!'},
    'END-OF-RAINBOW':{'u':'ON-RAINBOW|!','ne':'ON-RAINBOW|!','e':'ON-RAINBOW|!'},
    'ARAGAIN-FALLS':{'w':'ON-RAINBOW|!','u':'ON-RAINBOW|!'},
    'MAZE-2':{'d':'MAZE-4'},'MAZE-7':{'d':'DEAD-END-1'},'MAZE-9':{'d':'MAZE-11'},'MAZE-12':{'d':'MAZE-5'},
  },
  feat={'WEST-OF-HOUSE':[['e','boarded']],'LIVING-ROOM':[['w','nailed']]},
  pins={
    # surface
    'WEST-OF-HOUSE':(1,2),'NORTH-OF-HOUSE':(2,1,2,1),'SOUTH-OF-HOUSE':(2,3,2,1),'EAST-OF-HOUSE':(4,2),
    'FOREST-1':(0,1,1,2),'PATH':(2.5,0),'GRATING-CLEARING':(2.5,-1),'UP-A-TREE':(3.5,-1),'FOREST-2':(4.5,0),'MOUNTAINS':(5.5,0),
    'CLEARING':(5,2),'FOREST-3':(4.6,3.2),'CANYON-VIEW':(6,2),'CLIFF-MIDDLE':(7,2),'CANYON-BOTTOM':(7,3),'END-OF-RAINBOW':(8,2),
    'ON-RAINBOW':(9,2),'ARAGAIN-FALLS':(10,2),'STONE-BARROW':(0.4,3.3),
    'LIVING-ROOM':(2,2,1,1,[16,22,84,56]),'KITCHEN':(3,2,1,1,[0,22,76,56]),'ATTIC':(3,2),
    # underground core
    'CELLAR':(4,6),'TROLL-ROOM':(4,5),'EAST-OF-CHASM':(4,7),'GALLERY':(5,7),'STUDIO':(5,6),'EW-PASSAGE':(5,5),'ROUND-ROOM':(6,5),
    'NS-PASSAGE':(6,4),'CHASM-ROOM':(6,3),'DEEP-CANYON':(7,3),'RESERVOIR-SOUTH':(6,2,2,1),'RESERVOIR':(6,1,2,1),'RESERVOIR-NORTH':(6,0,2,1),
    'STREAM-VIEW':(5,2),'IN-STREAM':(5,1),'ATLANTIS-ROOM':(6.5,-1),'DAM-ROOM':(8,2),'DAM-LOBBY':(8,1),'MAINTENANCE-ROOM':(9,0),'DAM-BASE':(9,2),
    'RIVER-1':(10,2),'RIVER-2':(10,3),'RIVER-3':(10,4),'RIVER-4':(10,5),'RIVER-5':(10,6),'WHITE-CLIFFS-NORTH':(9,4),'WHITE-CLIFFS-SOUTH':(9,5),
    'SANDY-BEACH':(11,5),'SHORE':(11,6),'SANDY-CAVE':(12,4),'DAMP-CAVE':(8,4),'LOUD-ROOM':(7,5),'NARROW-PASSAGE':(6,6),'MIRROR-ROOM-2':(6,7),
    'WINDING-PASSAGE':(6,8),'TINY-CAVE':(7,8),'ENTRANCE-TO-HADES':(7,9),'LAND-OF-LIVING-DEAD':(7,10),'ENGRAVINGS-CAVE':(7,6),'DOME-ROOM':(8,6),
    'TORCH-ROOM':(8,7),'NORTH-TEMPLE':(8,8),'EGYPT-ROOM':(9,8),'SOUTH-TEMPLE':(8,9),
    # maze
    'MAZE-1':(3,5),'MAZE-4':(2,5),'DEAD-END-1':(2,4),'MAZE-2':(3,6),'MAZE-3':(2,6),'MAZE-5':(2,7),'DEAD-END-2':(3,7),'MAZE-6':(1,8),
    'MAZE-7':(2,8),'MAZE-8':(3,8),'DEAD-END-3':(3,9),'MAZE-15':(2,9),'MAZE-14':(1,9),'CYCLOPS-ROOM':(3,10),'STRANGE-PASSAGE':(4,10),
    'TREASURE-ROOM':(2,10),'MAZE-9':(1,6),'MAZE-13':(1,5),'MAZE-10':(1,4),'MAZE-12':(0,6),'MAZE-11':(0,4),'GRATING-ROOM':(1,3),'DEAD-END-4':(0,5),
    # mines (north-west, reached from Atlantis)
    'SMALL-CAVE':(5.5,-2),'TWISTING-PASSAGE':(4.5,-2),'MIRROR-ROOM-1':(5,-3),'COLD-PASSAGE':(5,-4),'SLIDE-ROOM':(4,-4),'MINE-ENTRANCE':(4,-5),
    'SQUEEKY-ROOM':(3,-5),'BAT-ROOM':(3,-6),'SHAFT-ROOM':(4,-6),'SMELLY-ROOM':(4,-7),'GAS-ROOM':(5,-7),'MINE-1':(6,-7),'MINE-2':(7,-8),
    'MINE-3':(8,-7),'MINE-4':(7,-6),'LADDER-TOP':(7,-5),'LADDER-BOTTOM':(7,-4),'DEAD-END-5':(7,-3),'TIMBER-ROOM':(6,-4),'LOWER-SHAFT':(6,-5),'MACHINE-ROOM':(6,-6),
  },
  structs={'house':{'s':'surface','b':[206,212,174,76],'n':'White House','show':['WEST-OF-HOUSE','NORTH-OF-HOUSE','SOUTH-OF-HOUSE','EAST-OF-HOUSE','KITCHEN','LIVING-ROOM']}},
  regions=[('House',r'.*-OF-HOUSE|KITCHEN|LIVING-ROOM|ATTIC|STONE-BARROW'),('Forest',r'FOREST-\d|MOUNTAINS|PATH|UP-A-TREE|.*CLEARING'),
           ('Canyon',r'CANYON-.*|CLIFF-MIDDLE|.*RAINBOW|ARAGAIN-FALLS'),('Cellar',r'CELLAR|TROLL-ROOM|EAST-OF-CHASM|GALLERY|STUDIO'),
           ('Maze',r'MAZE-\d+|DEAD-END-[1-4]|GRATING-ROOM|CYCLOPS-ROOM|STRANGE-PASSAGE|TREASURE-ROOM'),
           ('Round Room',r'EW-PASSAGE|ROUND-ROOM|NS-PASSAGE|CHASM-ROOM|LOUD-ROOM|DAMP-CAVE|DEEP-CANYON|NARROW-PASSAGE|ENGRAVINGS-CAVE'),
           ('Dam',r'RESERVOIR.*|STREAM-VIEW|IN-STREAM|DAM-.*|MAINTENANCE-ROOM|ATLANTIS-ROOM'),('River',r'RIVER-\d|WHITE-CLIFFS-.*|SHORE|SANDY-.*'),
           ('Temple',r'DOME-ROOM|TORCH-ROOM|.*-TEMPLE|EGYPT-ROOM'),('Hades',r'MIRROR-ROOM-2|WINDING-PASSAGE|TINY-CAVE|ENTRANCE-TO-HADES|LAND-OF-LIVING-DEAD'),
           ('Mines',r'.*')],
)
# ---------------------------------------------------------------- ZORK II
G['2'] = dict(
  title='Zork II', start='INSIDE-BARROW', maxscore=400,
  sheets={'main':'Underground','bank':'Bank of Zork'},
  terrain=[(r'INSIDE-BARROW|ROOM-8|MENHIR-ROOM|KENNEL|STAIRWAY-TOP|CERBERUS-ROOM|ZORK3|RIDDLE-ROOM|PEARL-ROOM|SAFE-ROOM|CAGE-ROOM|DREARY-ROOM|TINY-ROOM|COBWEBBY-CORRIDOR','stone'),
           (r'GARDEN-NORTH|FORMAL-GARDEN|TOPIARY-ROOM','garden'),(r'GAZEBO-ROOM|LIBRARY|TEA-ROOM|OFFICE|POSTS-ROOM|POOL-ROOM','wood'),
           (r'SHALLOW-FORD|DEEP-FORD','river'),(r'STREAM-PATH','shore'),(r'MARBLE-HALL|BANK-ENTRANCE|TELLER-.*|VIEWING-.*|SMALL-ROOM|VAULT|DEPOSITORY','vault'),
           (r'FRESCO-ROOM','hall'),(r'COOL-ROOM|GLACIER-ROOM','ice'),(r'LAVA-.*|VOLCANO-.*','lava'),(r'DIAMOND-\d','hall'),(r'CRYPT-.*','temple'),
           (r'GUARDIAN-ROOM|WIZARDS-.*|WORKBENCH-ROOM|TROPHY-ROOM|PENTAGRAM-ROOM|AQUARIUM-ROOM|CAROUSEL-ROOM','magic'),(r'IN-AQUARIUM','lake'),
           (r'VAIR-\d','air'),(r'LEDGE-\d','lava'),(r'MAGNET-ROOM|MACHINE-ROOM|IN-CAGE','dam'),(r'WELL-.*','hall'),(r'DEAD-PALANTIR-\d','mist')],
  tdefault='cave',
  shape={'CAROUSEL-ROOM':'round','WELL-TOP':'round','WELL-BOTTOM':'round','DIAMOND-5':'oct','GAZEBO-ROOM':'oct','PENTAGRAM-ROOM':'oct'},
  maze=r'DIAMOND-\d',
  ex={
    'STREAM-PATH':{'w':'MARBLE-HALL|!'},'MARBLE-HALL':{'e':'STREAM-PATH|!'},
    'MENHIR-ROOM':{'sw':'KENNEL|!'},'KENNEL':{'ne':'MENHIR-ROOM|door','out':'MENHIR-ROOM|door'},
    'CRYPT-ROOM':{'s':'ZORK3|!','n':'CRYPT-ANTEROOM|door'},'CRYPT-ANTEROOM':{'s':'CRYPT-ROOM|door','in':'CRYPT-ROOM|door'},
    'GUARDIAN-ROOM':{'s':'WIZARDS-WORKSHOP|door','in':'WIZARDS-WORKSHOP|door'},'WIZARDS-WORKSHOP':{'n':'GUARDIAN-ROOM|door','out':'GUARDIAN-ROOM|door'},
    'RIDDLE-ROOM':{'e':'PEARL-ROOM|door'},
    'LEDGE-1':{'w':'VOLCANO-BOTTOM|!'},'LEDGE-2':{'w':'VOLCANO-BOTTOM|!'},
    'GLACIER-ROOM':{'w':'LAVA-ROOM|!'},
    'TINY-ROOM':{'n':'DREARY-ROOM|door','in':'DREARY-ROOM|door'},'DREARY-ROOM':{'s':'TINY-ROOM|door','out':'TINY-ROOM|door'},
    'MAGNET-ROOM':{'e':'MACHINE-ROOM','se':'TEA-ROOM','out':'TEA-ROOM','n':'|never','s':'|never','w':'|never','ne':'|never','nw':'|never','sw':'|never'},
    'DEPOSITORY':{'w':'TELLER-WEST','e':'TELLER-EAST'},
    # balloon ride: map-only links through the volcano air
    'VOLCANO-BOTTOM':{'u':'VAIR-1'},'VAIR-1':{'u':'VAIR-2','d':'VOLCANO-BOTTOM'},'VAIR-2':{'u':'VAIR-3','d':'VAIR-1'},
    'VAIR-3':{'u':'VAIR-4','d':'VAIR-2','w':'VOLCANO-VIEW|!'},'VAIR-4':{'d':'VAIR-3'},
    'WELL-BOTTOM':{'u':'WELL-TOP'},'WELL-TOP':{'d':'WELL-BOTTOM'},
    'TEA-ROOM':{'e':'POSTS-ROOM|!'},'POSTS-ROOM':{'w':'TEA-ROOM'},
  },
  exclude=['DEAD-PALANTIR-1','DEAD-PALANTIR-2','DEAD-PALANTIR-3','DEAD-PALANTIR-4'],
  alias={'IN-CAGE':'CAGE-ROOM'},
  pins={'INSIDE-BARROW':(0,0),'NARROW-TUNNEL':(0,1),'FOOT-BRIDGE':(0,2),'GREAT-CAVERN':(-1,3),'SHALLOW-FORD':(-1,4),'DARK-TUNNEL':(-1,5),
        'GARDEN-NORTH':(0,6),'GAZEBO-ROOM':(1,6),'FORMAL-GARDEN':(0,7),'TOPIARY-ROOM':(0,8),'STREAM-PATH':(-2,6.5),'CAROUSEL-ROOM':(-2,8),
        'MARBLE-HALL':(-3,6.5),'DEEP-FORD':(-3,5.5),'RAVINE-LEDGE':(-3,4.5),'TINY-ROOM':(-3,3.5),'DREARY-ROOM':(-3,2.5),
        'LEDGE-TUNNEL':(-4,4.5),'DRAGON-ROOM':(-5,4.5),'DRAGON-LAIR':(-5,3.5),'FRESCO-ROOM':(-6,4.5),'BANK-ENTRANCE':(-7,4.5),
        'STONE-BRIDGE':(-5,5.5),'COOL-ROOM':(-4.5,7),'GLACIER-ROOM':(-5.5,7),'LAVA-ROOM':(-6.5,7),'VOLCANO-BOTTOM':(-6.5,8),
        'LAVA-TUBE':(-5.5,8),'VOLCANO-VIEW':(-6.5,9.5),'COBWEBBY-CORRIDOR':(-4,9),'GUARDIAN-ROOM':(-4,10),'WIZARDS-WORKSHOP':(-4,11),
        'WORKBENCH-ROOM':(-5,11),'TROPHY-ROOM':(-4,12),'PENTAGRAM-ROOM':(-5,12),'AQUARIUM-ROOM':(-6,11),'IN-AQUARIUM':(-7,11),'WIZARDS-QUARTERS':(-6,12),
        'ROOM-8':(-3,8),'MENHIR-ROOM':(-2,9),'KENNEL':(-3,10),'STAIRWAY-TOP':(-2,10),'RIDDLE-ROOM':(-1,9),'PEARL-ROOM':(0,9.5),'WELL-BOTTOM':(1,9.5),
        'WELL-TOP':(1,10.5),'TEA-ROOM':(2,10.5),'MAGNET-ROOM':(2,9.5),'MACHINE-ROOM':(3,9.5),'CAGE-ROOM':(3,10.5),'POSTS-ROOM':(2.5,11.5),'POOL-ROOM':(3.5,11.5),
        'SMALL-ROOM':(-5,2.5),'VAULT':(-4,2.5),'ZORK3':(1,15),'VAIR-1':(-8,8),'VAIR-2':(-8,7),'VAIR-3':(-8,6),'VAIR-4':(-8,5),'LEDGE-1':(-9,7),'LIBRARY':(-9,8),'LEDGE-2':(-9,5),'SAFE-ROOM':(-9,6)},
)
# ---------------------------------------------------------------- ZORK III
G['3'] = dict(
  title='Zork III', start='ZORK2-STAIR', maxscore=7,
  sheets={'main':'Underground'},
  terrain=[(r'CP-ANTE|CP-OUT|CP','puzzle'),(r'MR[A-G]|MR[A-G][EW]|MREYE','hall'),(r'IN-MIRROR','magic'),(r'MR-ANTE|KEY-ROOM|VIEW-ROOM|ZORK2-STAIR','stone'),
           (r'.*-CORRIDOR|BEHIND-DOOR|FRONT-DOOR|PARAPET|CELL|PRISON-CELL|GOOD-CELL','stone'),(r'NIRVANA|JEWEL-ROOM','vault'),(r'ROCKY-ROOM','crystal'),
           (r'WIDE-HALL|MUSEUM-.*','hall'),(r'TECH-MUSEUM','dam'),(r'SHADOW-\d','shadow'),(r'FLATHEAD-OCEAN|ON-LAKE|IN-LAKE','lake'),
           (r'CLEARING|SLOPE','barren'),(r'CLIFF.*|AQ-VIEW','canyon'),(r'FOGGY-ROOM','mist'),(r'LAKE-SHORE|FAR-SHORE|SOUTH-SHORE','beach'),
           (r'AQ-\d','hall')],
  tdefault='cave',
  shape={'CP':'rect','PARAPET':'rect'},
  maze=r'SHADOW-\d|DARK-\d',
  alias={'MID-CP-ANTE':'CP-ANTE','MID-CP-OUT':'CP-OUT','MID-MUSEUM-ENTRANCE':'MUSEUM-ENTRANCE','MID-JEWEL-ROOM':'JEWEL-ROOM','MID-TECH-MUSEUM':'TECH-MUSEUM',
         'OLD-TECH-MUSEUM':'TECH-MUSEUM','OLD-JEWEL-ROOM':'JEWEL-ROOM','OLD-MUSEUM-ENTRANCE':'MUSEUM-ENTRANCE','PRISON-CELL':'CELL','GOOD-CELL':'CELL'},
  exclude=['LADDER-TOP','LADDER-BOTTOM','DEAD-END-5','TIMBER-ROOM','LOWER-SHAFT','MACHINE-ROOM','ROOM-8','ZORK-IV'],
  ex={
    'CP-ANTE':{'d':'CP'},'CP':{'u':'CP-ANTE','n':'|never','s':'|never','e':'|never','w':'|never','ne':'|never','nw':'|never','se':'|never','sw':'|never'},
    'CP-OUT':{'e':'CP|door!'},
    'FRONT-DOOR':{'s':'MRD','n':'BEHIND-DOOR|door'},'BEHIND-DOOR':{'s':'FRONT-DOOR|door'},
    'MRD':{'s':'MRG','se':'|never','sw':'|never'},'MRG':{'n':'MRD','s':'MRC','nw':'|never','ne':'|never','sw':'|never','se':'|never'},
    'MRC':{'n':'MRG','s':'MRB','nw':'|never','ne':'|never','sw':'|never','se':'|never'},'MRB':{'n':'MRC','s':'MRA','nw':'|never','ne':'|never','sw':'|never','se':'|never'},
    'MRA':{'n':'MRB','nw':'|never','ne':'|never'},'MREYE':{'n':'MRA','nw':'|never','ne':'|never'},
    'MRDE':{'w':'|never'},'MRDW':{'w':'|never'},'MRGE':{'w':'|never'},'MRGW':{'e':'|never'},'MRCE':{'w':'|never'},'MRCW':{'e':'|never'},
    'MRBE':{'w':'|never'},'MRBW':{'e':'|never'},'MRAE':{'w':'|never'},'MRAW':{'e':'|never'},
    'IN-MIRROR':{k:'|never' for k in ['out','n','s','nw','ne','se','sw','w','e']},
    'MR-ANTE':{'s':'MSTAIRS|!','u':'MSTAIRS|!'},'MSTAIRS':{'n':'MR-ANTE|!','d':'MR-ANTE|!'},
    'SOUTH-CORRIDOR':{'n':'CELL|door!'},'NORTH-CORRIDOR':{'s':'CELL|door'},'CELL':{'n':'NORTH-CORRIDOR|door','out':'NORTH-CORRIDOR|door','s':'NIRVANA|door!'},
    'MUSEUM-ANTE':{'e':'MUSEUM-ENTRANCE|!'},'MUSEUM-ENTRANCE':{'w':'MUSEUM-ANTE|!','e':'JEWEL-ROOM|door','n':'TECH-MUSEUM|door'},
    'JEWEL-ROOM':{'w':'MUSEUM-ENTRANCE|door','out':'MUSEUM-ENTRANCE|door'},'TECH-MUSEUM':{'s':'MUSEUM-ENTRANCE|door','out':'MUSEUM-ENTRANCE|door'},
    'KEY-ROOM':{'d':'AQ-1|grate!'},'AQ-2':{'n':'AQ-3|!'},'AQ-3':{'s':'AQ-2|!'},
    'CLIFF':{'d':'CLIFF-LEDGE'},
  },
  pins={'ZORK2-STAIR':(0,0),'JUNCTION':(0,1),'DAMP-PASSAGE':(1,1),'DEAD-END':(2,1.5),'MSTAIRS':(2,0.5),'MR-ANTE':(2,-0.5),'MREYE':(2,-1.5),
        'MRA':(2,-2.5),'MRB':(2,-3.5),'MRC':(2,-4.5),'MRG':(2,-5.5),'MRD':(2,-6.5),'FRONT-DOOR':(2,-7.5),'BEHIND-DOOR':(2,-8.5),
        'MRAE':(3,-2.5),'MRAW':(1,-2.5),'MRBE':(3,-3.5),'MRBW':(1,-3.5),'MRCE':(3,-4.5),'MRCW':(1,-4.5),'MRGE':(3,-5.5),'MRGW':(1,-5.5),
        'MRDE':(3,-6.5),'MRDW':(1,-6.5),'IN-MIRROR':(4,-4.5),
        'SOUTH-CORRIDOR':(2,-9.5),'EAST-CORRIDOR':(3,-10.5),'WEST-CORRIDOR':(1,-10.5),'NORTH-CORRIDOR':(2,-11.5),'CELL':(2,-10.5),'PARAPET':(2,-12.5),'NIRVANA':(4,-9.5),
        'CREEPY-CRAWL':(0,2),'TIGHT-SQUEEZE':(1,2.5),'ROCKY-ROOM':(2,2.5),'WIDE-HALL':(2,3.5),'MUSEUM-ANTE':(2,4.5),'MUSEUM-ENTRANCE':(3,4.5),
        'JEWEL-ROOM':(4,4.5),'TECH-MUSEUM':(3,3.5),'CP-ANTE':(3,5.5),'CP-OUT':(2,5.5),'CP':(3,6.5,2,2),
        'FOGGY-ROOM':(0,3),'LAKE-SHORE':(0,4),'ON-LAKE':(-1,5),'IN-LAKE':(0,6),'FAR-SHORE':(-2,5),'VIEW-ROOM':(-2,6),'SOUTH-SHORE':(-1,6),
        'AQ-VIEW':(1,5),'DARK-1':(-1,7),'DARK-2':(-1,8),'KEY-ROOM':(0,8),'AQ-1':(1,8),'AQ-2':(1,7),'AQ-3':(1,6),
        'CLEARING':(-1,1),'CLIFF':(-2,1),'SLOPE':(-2,0),'CLIFF-BASE':(-3,0),'CLIFF-LEDGE':(-3,1),'FLATHEAD-OCEAN':(-4,2),
        'SHADOW-1':(-1,3),'SHADOW-2':(-2,2),'SHADOW-3':(-2,3),'SHADOW-4':(-2,4),'SHADOW-5':(-1,4),'SHADOW-6':(-3,4),'SHADOW-7':(-3,3),'SHADOW-8':(-3,2)},
  regions=[],
)

def build(gk, cfg):
    raw = Z[gk]; alias = cfg.get('alias', {}); excl = set(cfg.get('exclude', [])) | set(alias)
    rooms = {}
    for rid, r in raw.items():
        if rid in excl: continue
        ex = {}
        for d, e in r['exits'].items():
            if d == 'in' and not e.get('to') and not e.get('per'): continue
            to = e.get('to')
            if to: to = alias.get(to, to)
            if not to or to in excl: continue
            kind = ''
            if e.get('if'):
                kind = 'door' if e.get('door') else ''
            ex[d] = to + ('|' + kind if kind else '')
        for d, v in cfg.get('ex', {}).get(rid, {}).items():
            if v.startswith('|never') or v.endswith('|never'): ex.pop(d, None); continue
            ex[d] = v
        # drop exits to excluded rooms
        ex = {d: v for d, v in ex.items() if v.split('|')[0] in raw or v.split('|')[0] in [alias.get(x, x) for x in raw]}
        sheet = cfg.get('sheet_over', {}).get(rid) or (('surface' if rid in cfg.get('surface', []) else 'under') if 'surface' in cfg else 'main')
        t = terr(cfg['terrain'], rid, cfg['tdefault'])
        flags = r.get('flags', [])
        o = {'n': r.get('name', rid), 's': sheet, 't': t, 'x': {d: ex[d] for d in sorted(ex, key=lambda q: ORDER.index(q) if q in ORDER else 99)}}
        if 'ONBIT' not in flags and t not in ('air',): o['dk'] = 1
        if re.fullmatch(cfg.get('maze', '^$'), rid): o['mz'] = 1
        if rid in cfg.get('shape', {}): o['sh'] = cfg['shape'][rid]
        if rid in cfg.get('feat', {}): o['f'] = cfg['feat'][rid]
        for name, pat in cfg.get('regions', []):
            if re.fullmatch(pat, rid): o['g'] = name; break
        rooms[rid] = o
    # ---- layout
    pins = cfg.get('pins', {}); occ = {}
    def cells(x, y, w, h): return [(round((x + i) * 2), round((y + j) * 2)) for i in range(w) for j in range(h)]
    def free(sheet, x, y, w=1, h=1):
        for (cx, cy) in cells(x, y, w, h):
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    if (sheet, cx + dx, cy + dy) in occ: return False
        return True
    def put(rid, x, y, w=1, h=1, b=None):
        o = rooms[rid]; o['p'] = [x, y]
        if (w, h) != (1, 1): o['z'] = [w, h]
        if b: o['b'] = b
        for c in cells(x, y, w, h): occ[(o['s'],) + c] = rid
    for rid, pv in pins.items():
        if rid not in rooms: print('pin for unknown', gk, rid); continue
        x, y = pv[0], pv[1]; w, h = (pv[2], pv[3]) if len(pv) >= 4 else (1, 1); b = pv[4] if len(pv) > 4 else None
        o = rooms[rid]; o['p'] = [x, y]
        if (w, h) != (1, 1): o['z'] = [w, h]
        if b: o['b'] = b
        for c in cells(x, y, w, h): occ[(o['s'],) + c] = rid
    q = collections.deque([r for r in rooms if 'p' in rooms[r]])
    if not q: put(cfg['start'], 0, 0); q.append(cfg['start'])
    placed_auto = []
    while True:
        while q:
            a = q.popleft(); A = rooms[a]; ax, ay = A['p']
            for d in sorted(A['x'], key=lambda q2: ORDER.index(q2) if q2 in ORDER else 99):
                b = A['x'][d].split('|')[0]
                if b not in rooms or 'p' in rooms[b] or rooms[b]['s'] != A['s']: continue
                vx, vy = VEC.get(d, (0, 0))
                if (vx, vy) == (0, 0): vx, vy = {'u': (1, -1), 'd': (1, 1), 'in': (1, 0), 'out': (-1, 0)}.get(d, (1, 0))
                best = None
                for rr in range(0, 7):
                    for i in range(-rr, rr + 1):
                        for j in range(-rr, rr + 1):
                            if max(abs(i), abs(j)) != rr: continue
                            x, y = ax + vx + i, ay + vy + j
                            if not free(A['s'], x, y): continue
                            cost = math.hypot(i, j) - 0.3 * (i * vx + j * vy)
                            if best is None or cost < best[0]: best = (cost, x, y)
                    if best: break
                put(b, best[1], best[2]); q.append(b); placed_auto.append(b)
        rest = [r for r in rooms if 'p' not in rooms[r]]
        if not rest: break
        # unreachable from pins via same-sheet exits: seed from any exit into a placed room
        seeded = False
        for r in rest:
            for d, v in rooms[r]['x'].items():
                t = v.split('|')[0]
                if t in rooms and 'p' in rooms[t] and rooms[t]['s'] == rooms[r]['s']:
                    tx, ty = rooms[t]['p']; vx, vy = VEC.get(d, (1, 0))
                    for rr in range(1, 8):
                        cand = [(tx - vx * rr + i, ty - vy * rr + j) for i in range(-rr, rr + 1) for j in range(-rr, rr + 1)]
                        cand = [c for c in cand if free(rooms[r]['s'], *c)]
                        if cand: put(r, *min(cand, key=lambda c: math.hypot(c[0] - tx + vx, c[1] - ty + vy))); break
                    q.append(r); seeded = True; break
            if seeded: break
        if not seeded:
            r = rest[0]; ys = [o['p'][1] for o in rooms.values() if 'p' in o and o['s'] == rooms[r]['s']] or [0]
            put(r, 0, max(ys) + 2); q.append(r)
    out = {'game': gk, 'title': cfg['title'], 'start': cfg['start'], 'max': cfg['maxscore'], 'sheets': cfg['sheets'], 'rooms': rooms}
    if cfg.get('structs'): out['structs'] = cfg['structs']
    if alias: out['alias'] = alias
    return out, placed_auto

atlas = {}
for gk, cfg in G.items():
    a, auto = build(gk, cfg)
    atlas[gk] = a
    print(gk, len(a['rooms']), 'rooms; auto-placed:', auto)
json.dump(atlas, open(OUT, 'w'), separators=(',', ':'))
print('bytes', os.path.getsize(OUT))
