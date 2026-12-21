import os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); SRC=sys.argv[1] if len(sys.argv)>1 else '/tmp/zsrc'  # dir holding zork1/ zork2/ zork3/ clones
import re, json, sys
DIRS={'NORTH':'n','SOUTH':'s','EAST':'e','WEST':'w','NE':'ne','NW':'nw','SE':'se','SW':'sw','UP':'u','DOWN':'d','IN':'in','OUT':'out','LAND':'land'}
def blocks(txt):
    i=0
    while True:
        j=txt.find('<ROOM ',i)
        if j<0: return
        # match brackets, skipping strings
        depth=0;k=j;instr=False
        while k<len(txt):
            c=txt[k]
            if instr:
                if c=='\\': k+=1
                elif c=='"': instr=False
            else:
                if c=='"': instr=True
                elif c in '<(': depth+=1
                elif c in '>)':
                    depth-=1
                    if depth==0: break
            k+=1
        yield txt[j:k+1]; i=k+1
def props(b):
    # top-level (...) groups inside the ROOM form
    out=[];depth=0;instr=False;start=None
    for k,c in enumerate(b):
        if instr:
            if c=='\\': continue
            if c=='"': instr=False
            continue
        if c=='"': instr=True; continue
        if c in '<(':
            depth+=1
            if depth==2 and c=='(': start=k
        elif c in '>)':
            if depth==2 and c==')' and start is not None: out.append(b[start+1:k]); start=None
            depth-=1
    return out
def parse(path):
    txt=open(path,encoding='latin-1').read()
    rooms={}
    for b in blocks(txt):
        rid=b.split()[1].strip('>')
        r={'id':rid,'exits':{}}
        for p in props(b):
            toks=re.findall(r'"(?:[^"\\]|\\.)*"|\S+',p)
            if not toks: continue
            key=toks[0]
            if key=='DESC': r['name']=toks[1].strip('"')
            elif key=='FLAGS': r['flags']=toks[1:]
            elif key=='GLOBAL': r['globals']=toks[1:]
            elif key in DIRS:
                d=DIRS[key];rest=toks[1:]
                e={}
                if rest[0]=='TO':
                    e['to']=rest[1]
                    if 'IF' in rest:
                        i=rest.index('IF'); e['if']=rest[i+1]
                        if 'IS' in rest: e['door']=True
                    if 'ELSE' in rest: e['else']=True
                elif rest[0]=='PER': e['per']=rest[1]
                elif rest[0].startswith('"'): e['blocked']=rest[0].strip('"')[:60]
                else: e['raw']=' '.join(rest)
                r['exits'][d]=e
        rooms[rid]=r
    return rooms
if __name__=='__main__':
    allr={}
    for g,fs in {'1':['zork1/1dungeon.zil'],'2':['zork2/2dungeon.zil'],'3':['zork3/3dungeon.zil','zork3/3actions.zil']}.items():
        rr={}
        for f in fs: rr.update(parse(os.path.join(SRC,f)))
        allr[g]=rr
        print(g,len(rr))
    json.dump(allr,open(os.path.join(HERE,'zil_rooms.json'),'w'),indent=0)
