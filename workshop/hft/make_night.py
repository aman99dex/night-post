# Makes night.feed and orders.txt. The expected orders come from this simple program, not from the C++ answer.
import random, struct, sys
random.seed(20261)
D='workshop/hft/16-from-tick-to-order/'
mid=512.0; orders={}; nid=1; msgs=[]
def best():
    b=[p for s,p,q in orders.values() if s=='B']; a=[p for s,p,q in orders.values() if s=='S']
    return max(b,default=None),min(a,default=None)
def one():
    global nid,mid
    mid=min(900,max(120,mid+random.gauss(0,.35)))
    b,a=best()
    r=random.random()
    if (len(orders)<14 or r<.42) and len(orders)<46:
        s=random.choice('BS'); off=1+int(random.expovariate(.55))
        p=int(mid)-off if s=='B' else int(mid)+off
        if s=='B' and a: p=min(p,a-1)
        if s=='S' and b: p=max(p,b+1)
        q=random.choice([1,2,3,5,8,12,20,40,90,200]); i=nid; nid+=1
        orders[i]=(s,p,q); return ('A',i,s,p,q)
    # near the best price more happens
    ids=sorted(orders,key=lambda i:abs(orders[i][1]-mid)); i=ids[min(len(ids)-1,int(random.expovariate(.25)))]
    s,p,q=orders[i]
    if q>1 and random.random()<.5:
        x=random.randint(1,q); 
        if x==q: del orders[i]
        else: orders[i]=(s,p,q-x)
        return ('X',i,x)
    del orders[i]; return ('D',i)
def enc(m):
    if m[0]=='A': return struct.pack('>cIcHI',b'A',m[1],m[2].encode(),m[3],m[4])
    if m[0]=='X': return struct.pack('>cII',b'X',m[1],m[2])
    return struct.pack('>cI',b'D',m[1])
packets=[]; n=1
for _ in range(1500):
    ms=[one() for _ in range(random.choice([1,1,1,2,2,3,4,6]))]
    packets.append((n,ms)); n+=len(ms)
assert nid<8192
# expected
book={}; pos=0; last=None; exp=[]; blocked=0
for first,ms in packets:
    for m in ms:
        if m[0]=='A': book[m[1]]=[m[2],m[3],m[4]]
        elif m[0]=='X':
            book[m[1]][2]-=m[2]
            if book[m[1]][2]==0: del book[m[1]]
        else: del book[m[1]]
    bids={};asks={}
    for s,p,q in book.values(): d=bids if s=='B' else asks; d[p]=d.get(p,0)+q
    sig=None
    if bids and asks:
        b,a=max(bids),min(asks); assert b<a
        if bids[b]>=4*asks[a]: sig='B'
        elif asks[a]>=4*bids[b]: sig='S'
    if sig and sig!=last:
        p,q=(a,min(10,asks[a])) if sig=='B' else (b,min(10,bids[b]))
        np=pos+(q if sig=='B' else -q)
        if abs(np)<=40: pos=np; exp.append((first+len(ms)-1,sig,p,q))
        else: blocked+=1
    last=sig
# the two lines
air=[]; damaged=lost=0
for k,(first,ms) in enumerate(packets):
    raw=struct.pack('>QH',first,len(ms))+b''.join(map(enc,ms)); assert len(raw)<=256
    good=random.randrange(2)
    for line in range(2):
        t=k+random.random()*3+(random.random()*24 if random.random()<.08 else 0); data=raw
        if line!=good:
            r=random.random()
            if r<.08: lost+=1; continue
            if r<.12:
                damaged+=1; z=random.randrange(3)
                if z==0: data=raw[:random.randrange(1,len(raw))]
                elif z==1: data=raw+bytes([random.randrange(256)])
                else: data=raw[:10]+b'?'+raw[11:]
        air.append((t,data))
air.sort(key=lambda x:x[0])
# how many wait
nxt=1; hold=set(); most=0; size={f:len(ms) for f,ms in packets}
for t,d in air:
    if len(d)<10: continue
    f=struct.unpack('>Q',d[:8])[0]
    if f>nxt: hold.add(f)
    elif f==nxt:
        nxt+=size[f]
        while nxt in hold: hold.discard(nxt); nxt+=size[nxt]
    most=max(most,len(hold))
assert most<=32
open(D+'night.feed','wb').write(b''.join(struct.pack('>H',len(d))+d for t,d in air))
open(D+'orders.txt','w',newline='\n').write(''.join(f'{c} {s} {p} {q}\n' for c,s,p,q in exp))
print(len(packets),'packets',n-1,'messages',nid-1,'ids',len(air),'copies',damaged,'damaged',lost,'lost','max wait',most,'orders',len(exp),'blocked',blocked,'buys',sum(e[1]=='B' for e in exp))
