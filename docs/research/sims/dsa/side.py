import sqlite3,hashlib,bisect,random,collections
# 1 index: VM steps
c=sqlite3.connect(':memory:',cached_statements=0); print('sqlite',sqlite3.sqlite_version)
def steps(q,a=()):
    n=[0]
    def h(): n[0]+=1; return 0
    c.set_progress_handler(h,1); list(c.execute(q,a)); c.set_progress_handler(None,0); return n[0]
for n in (100,10000,100000):
    c.execute('drop table if exists o'); c.execute('create table o(id integer primary key,cust int,amt int)')
    c.executemany('insert into o values(?,?,?)',((i,i*7919%n,i) for i in range(n)))
    q='select amt from o where cust=?'
    a=steps(q,(5,)); p=c.execute('explain query plan '+q,(5,)).fetchall()[0][3]
    ins0=steps('insert into o values(?,?,?)',(n+1,n+1,1))
    c.execute('create index ix on o(cust)'); b=steps(q,(5,)); p2=c.execute('explain query plan '+q,(5,)).fetchall()[0][3]
    ins1=steps('insert into o values(?,?,?)',(n+2,n+2,1))
    print('rows',n,'scan',a,p,'| index',b,p2,'| insert',ins0,'->',ins1)
# 2 consistent hashing 4->5
H=lambda s:int(hashlib.md5(s.encode()).hexdigest(),16)
K=[f'k{i}' for i in range(100000)]
def ring(N,v=100):
    r=sorted((H(f'n{i}-{j}'),i) for i in range(N) for j in range(v)); hs=[x[0] for x in r]
    return lambda k:r[bisect.bisect(hs,H(k))%len(r)][1]
for a,b in((4,5),(10,11)):
    r1,r2=ring(a),ring(b)
    print(a,'->',b,'mod moved',sum(H(k)%a!=H(k)%b for k in K)/len(K),'ring moved',sum(r1(k)!=r2(k) for k in K)/len(K))
for v in(1,100):
    r=ring(5,v); cnt=collections.Counter(map(r,K)); print('vnodes',v,'max/avg load',max(cnt.values())/20000)
# 3 cache: zipf-ish, scan pollution
def cache(reqs,cap,kind):
    d=collections.OrderedDict(); hit=0
    for k in reqs:
        if k in d:
            hit+=1
            if kind=='lru': d.move_to_end(k)
        else:
            if len(d)>=cap: d.popitem(last=False)
            d[k]=1
    return hit/len(reqs)
R=random.Random(1); n=10000; w=[1/(i+1) for i in range(n)]
z=R.choices(range(n),w,k=100000); lp=[i%1001 for i in range(100000)]
for nm,s in(('zipf',z),('loop 1001 keys',lp)): print(nm,{k:round(cache(s,1000,k),3) for k in('fifo','lru')})
# 4 retry storm: capacity 100/tick, clients 1000 fail at t=0
def storm(kind,cap=100,n=1000,seed=1):
    r=random.Random(seed); due=collections.defaultdict(list); due[0]=[0]*n; calls=0;t=0;left=n;peak=0
    while left:
        q=due.pop(t,[]); calls+=len(q); peak=max(peak,len(q)) if t else 0
        left-=min(cap,len(q))
        for a in q[cap:]:
            w=min(64,2**(a+1)); d={'now':1,'expo':w,'jitter':r.randint(1,w)}[kind]; due[t+d].append(a+1)
        t+=1
    return dict(calls=calls,finish=t,peak_retry=peak)
for k in('now','expo','jitter'): print(k,storm(k))
