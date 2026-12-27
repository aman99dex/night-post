"""Rush Dock harness. Charges: list read/write/append/pop-end 1, compare 1, insert/delete 1 + shifted/32, arrivals() 1+parcels, dispatch 50."""
import random, sys, time
class Clock: t=0; compute=0
C=Clock()
def charge(k): C.t+=k; C.compute+=k
class P:                       # parcel; comparing deadlines costs 1
    __slots__=('d','arr','id')
    def __init__(s,d,arr,i): s.d=d;s.arr=arr;s.id=i
    def __lt__(s,o): charge(1); return s.d<o.d
class L:                       # the game's metered list
    def __init__(s): s.a=[]
    def __len__(s): return len(s.a)
    def __getitem__(s,i): charge(1); return s.a[i]
    def __setitem__(s,i,v): charge(1); s.a[i]=v
    def append(s,v): charge(1); s.a.append(v)
    def pop(s,i=-1):
        n=len(s.a); i=i if i>=0 else n+i
        charge(1+(n-1-i+31)//32); return s.a.pop(i)
    def insert(s,i,v): charge(1+(len(s.a)-i+31)//32); s.a.insert(i,v)
def make(n,seed=7):
    r=random.Random(seed); h=n//2; ps=[]
    for k in range(h): ps.append(P(200*(k+1)+20*h,0,k))
    r.shuffle(ps)
    for k in range(n-h):
        a=20*h+400*(k+1); ps.append(P(a+r.randint(800,8000),a,h+k))
    return ps
class Dock:
    def __init__(s,ps): s.ps=ps; s.i=0; s.late=0; s.done=0; s.worst=0; s.peak=0
    def open(s): return s.done<len(s.ps)
    def arrivals(s):
        out=[]
        while s.i<len(s.ps) and s.ps[s.i].arr<=C.t: out.append(s.ps[s.i]); s.i+=1
        charge(1+len(out)); s.peak=max(s.peak,s.i-s.done); return out
    def wait(s): C.t=max(C.t,s.ps[s.i].arr)
    def dispatch(s,p):
        C.t+=50; s.done+=1
        if C.t>p.d: s.late+=1; s.worst=max(s.worst,C.t-p.d)
# ---- player solutions ----
def fifo(dock):
    pend=L(); head=0
    while dock.open():
        for p in dock.arrivals(): pend.append(p)
        if head==len(pend): dock.wait(); continue
        dock.dispatch(pend[head]); head+=1
def scan(dock):
    pend=L()
    while dock.open():
        for p in dock.arrivals(): pend.append(p)
        if len(pend)==0: dock.wait(); continue
        best=0; bp=pend[0]
        for i in range(1,len(pend)):
            p=pend[i]
            if p<bp: best=i; bp=p
        last=pend.pop()
        if best<len(pend): pend[best]=last
        dock.dispatch(bp)
def sorted_insert(dock):
    pend=L()                    # latest deadline first, so pop() is cheap
    while dock.open():
        for p in dock.arrivals():
            lo,hi=0,len(pend)
            while lo<hi:
                m=(lo+hi)//2
                if p<pend[m]: lo=m+1
                else: hi=m
            pend.insert(lo,p)
        if len(pend)==0: dock.wait(); continue
        dock.dispatch(pend.pop())
def push(h,p):
    h.append(p); i=len(h)-1
    while i>0:
        up=(i-1)//2; q=h[up]
        if not p<q: break
        h[i]=q; i=up
    h[i]=p
def pop(h):
    top=h[0]; p=h.pop(); n=len(h)
    if n==0: return top
    i=0
    while 2*i+1<n:
        c=2*i+1; q=h[c]
        if c+1<n:
            r=h[c+1]
            if r<q: c+=1; q=r
        if not q<p: break
        h[i]=q; i=c
    h[i]=p
    return top
def heap(dock):
    pend=L()
    while dock.open():
        for p in dock.arrivals(): push(pend,p)
        if len(pend)==0: dock.wait(); continue
        dock.dispatch(pop(pend))
if __name__=='__main__':
    for n in (16,100,1000,10000):
        for f in (fifo,scan,sorted_insert,heap):
            res=[]
            for seed in (7,8,9):
                C.t=C.compute=0; d=Dock(make(n,seed)); w=time.time(); f(d)
                assert d.done==n
                res.append((C.compute,round(C.compute/n,1),C.t,d.late,d.worst,d.peak))
                if n==10000 and f is scan: break
            print(n,f.__name__,'ops,ops/parcel,finish,late,worst,peak',res[0],'late other seeds',[x[3] for x in res[1:]],flush=True)
