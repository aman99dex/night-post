import heapq,bisect,random,time
# real CPython: keep n pending, 2000 times pop earliest + add one
for n in (100,1000,10000,100000):
    r=random.Random(1); base=[r.random() for _ in range(n)]; new=[r.random() for _ in range(2000)]; out=[]
    a=base[:]; t=time.perf_counter()
    m=2000 if n<=10000 else 100
    for x in new[:m]: a.remove(min(a)); a.append(x)
    out.append((time.perf_counter()-t)/m*1e6)
    a=sorted(base,reverse=True); a=[-x for x in a]; t=time.perf_counter()
    for x in new: a.pop(); bisect.insort(a,-x)
    out.append((time.perf_counter()-t)/2000*1e6)
    a=base[:]; heapq.heapify(a); t=time.perf_counter()
    for x in new: heapq.heappop(a); heapq.heappush(a,x)
    out.append((time.perf_counter()-t)/2000*1e6)
    print(n,'us per pop+add: min-scan %.2f insort %.2f heapq %.2f'%tuple(out))
