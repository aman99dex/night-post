# Joins two lines by number, times the gap, and recovers from a snapshot.
orders={}; levels={'buy':{}, 'sell':{}}
expected=1; buffer={}; recovering=False; gap_at=None
def change(s,p,n):
    L=levels[s]; L[p]=L.get(p,0)+n
    if L[p]<=0: del L[p]
def follow(p):
    if p.kind=='add':
        orders[p.id]=[p.side,p.price,p.lots]; change(p.side,p.price,p.lots)
    elif p.id in orders:
        o=orders[p.id]; g=o[2] if p.kind=='cancel' else min(o[2],p.lots)
        o[2]-=g; change(o[0],o[1],-g)
        if o[2]==0: del orders[p.id]
def write():
    b,a=levels['buy'],levels['sell']
    if b and a:
        x,y=max(b),min(a); show(x,b[x],y,a[y])
    else: hide()
def drain():
    global expected
    n=0
    while expected in buffer:
        follow(buffer.pop(expected)); expected+=1; n+=1
    return n
while is_open():
    p=listen()
    if p is None:
        if buffer and not recovering: ask_snapshot(); recovering=True
        continue
    if p.kind=='snapshot':
        recovering=False
        if p.seq>=expected:
            orders.clear(); levels['buy'].clear(); levels['sell'].clear()
            for id,s,pr,l in p.orders:
                orders[id]=[s,pr,l]; change(s,pr,l)
            expected=p.seq+1
            for k in [k for k in buffer if k<expected]: del buffer[k]
        drain(); gap_at=clock() if buffer else None; write(); continue
    if p.seq<expected: continue
    buffer[p.seq]=p
    if drain():
        gap_at=None if not buffer else clock()
        if not buffer: write()
    elif gap_at is None: gap_at=clock()
    if buffer and not recovering and clock()-gap_at>800:
        hide(); ask_snapshot(); recovering=True
