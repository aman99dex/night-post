# Quotes one tick inside the best prices, leans on the lots, and loads a snapshot after a gap.
book={}; levels={'buy':{}, 'sell':{}}
expected=1; buffer={}; trading=False; mine=(None,0,None,0)
def change(s,p,n):
    L=levels[s]; L[p]=L.get(p,0)+n
    if L[p]<=0: del L[p]
def clear():
    book.clear(); levels['buy'].clear(); levels['sell'].clear()
def opening():
    B,S=levels['buy'],levels['sell']
    prices=sorted(set(list(B)+list(S)))
    dem=sum(B.values()); sup=0; bestk=None; bp=None
    for p in prices:
        sup+=S.get(p,0)
        v=min(dem,sup); k=(-v,abs(dem-sup),p)
        if bestk is None or k<bestk: bestk=k; bp=p
        dem-=B.get(p,0)
    return bp
def put(*q, pos=None):
    global mine
    if q+(pos,)!=mine:
        quote(*q); mine=q+(pos,)
def apply(m):
    global trading
    if m.kind=='add':
        book[m.id]=[m.side,m.price,m.size]; change(m.side,m.price,m.size)
    elif m.kind in('cut','gone'):
        o=book.get(m.id)
        if o:
            g=o[2] if m.kind=='gone' else min(m.size,o[2])
            o[2]-=g; change(o[0],o[1],-g)
            if o[2]==0: del book[m.id]
    elif m.kind=='bell': open_at(opening())
    elif m.kind=='start': trading=True
    elif m.kind=='close': trading=False; clear(); put(None,0,None,0)
def make():
    if not trading: return
    B,S=levels['buy'],levels['sell']
    if not B or not S: put(None,0,None,0); return
    b,a=max(B),min(S)
    pos=position()
    lean=-round(pos/25)
    x=min(b+1+min(0,lean),a-1); y=max(a-1+max(0,lean),b+1)
    if pos>40: y=max(b+1,min(y,b+2))
    if pos<-40: x=min(a-1,max(x,a-2))
    if x>=y: x,y=b,a
    if y-x>WIDE:
        y=x+WIDE if pos>0 else y
        x=y-WIDE
    put(x,min(20,CAP-pos),y,min(20,CAP+pos),pos=pos)
def recover():
    global expected
    if mine[0] is not None: put(None,0,None,0)
    s=snapshot()
    if s.seq>=expected:
        clear()
        for i,sd,p,n in s.orders:
            book[i]=[sd,p,n]; change(sd,p,n)
        expected=s.seq+1
        for k in [k for k in buffer if k<expected]: del buffer[k]
    drain()
def drain():
    global expected
    while expected in buffer:
        apply(buffer.pop(expected)); expected+=1
waited=0
while is_open():
    m=next_message()
    if m is None: break
    if m.seq<expected: continue
    buffer[m.seq]=m
    drain()
    if buffer:
        waited+=1
        if waited>3: recover(); waited=0
    else: waited=0
    if not buffer: make()
