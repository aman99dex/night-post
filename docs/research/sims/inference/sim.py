import random, statistics as st, sys
# Qwen3-8B config.json: 36 layers, 8 KV heads, head_dim 128, bf16
KV=2*36*8*128*2; W=16.381e9; PARAMS=W/2
VRAM=24e9; USE=.92; BW=300e9*.80; FLOPS=121e12*.50; OVER=.002; BLOCK=16
BLOCKS=int((VRAM*USE-W)//(KV*BLOCK)); CAP=1024   # CAP = max_new_tokens the client asked for
class Req:
    def __init__(s,i,t,p,o): s.id=i;s.arrived=t;s.prompt=p;s._out=o;s.max_new=CAP;s.gen=0;s.done=0;s.target=p;s.blocks=0;s.reserved=False;s.first=None;s.end=None
def nb(tok): return -(-tok//BLOCK)
class GPU:
    def __init__(s,seed,rate,n):
        r=random.Random(seed);t=0;s.todo=[]
        for i in range(n):
            t+=r.expovariate(rate)
            s.todo.append(Req(i,t,min(2048,max(32,int(r.lognormvariate(6,.7)))),min(CAP,max(8,int(r.lognormvariate(5,.8))))))
        s.all=s.todo[:];s.q=[];s.run=[];s.now=0;s.free=BLOCKS;s.budget=None;s.preempt=0;s.wasted=0;s.maxstep=0;s.busy=0;s.occ=0
        s.pull()
    def pull(s):
        while s.todo and s.todo[0].arrived<=s.now: s.q.append(s.todo.pop(0))
    # ---- player API ----
    def finished(s): return not(s.todo or s.q or s.run)
    def waiting(s): return list(s.q)
    def running(s): return list(s.run)
    def kv_free(s): return s.free
    def kv_total(s): return BLOCKS
    def kv_need(s,r,worst=False): return nb(r.prompt+r.max_new) if worst else nb(r.target+1)
    def set_prefill_budget(s,n): s.budget=n
    def admit(s,r,reserve=False):
        n=s.kv_need(r,reserve)
        if n>s.free: return False
        s.free-=n;r.blocks=n;r.reserved=reserve;s.q.remove(r);s.run.append(r);return True
    def step(s):
        if not s.run:
            if not s.q and s.todo: s.now=s.todo[0].arrived
            else: s.now+=.01
            s.pull();return
        dec=[r for r in s.run if r.done>=r.target]
        for r in list(dec):                      # grow KV, evict newest when full
            while r in s.run and nb(r.done+1)>r.blocks:
                if s.free: s.free-=1;r.blocks+=1
                else:
                    v=s.run[-1];s.preempt+=1;s.wasted+=v.done
                    s.free+=v.blocks;v.blocks=0;v.target=v.prompt+v.gen;v.done=0;s.run.remove(v);s.q.insert(0,v)
        dec=[r for r in dec if r in s.run]
        room=10**9 if s.budget is None else max(0,s.budget-len(dec)); pre=[]
        for r in s.run:
            if r.done<r.target and room>0:
                c=min(room,r.target-r.done);pre.append((r,c));room-=c
        tok=len(dec)+sum(c for _,c in pre)
        dt=max((W+KV*sum(r.done for r in s.run))/BW, 2*PARAMS*tok/FLOPS)+OVER
        s.now+=dt;s.busy+=dt;s.occ+=dt*len(s.run);s.maxstep=max(s.maxstep,dt)
        for r in dec: r.done+=1;r.gen+=1
        for r,c in pre:
            r.done+=c
            if r.done==r.target:
                r.gen+=1
                if r.first is None:r.first=s.now
        for r in list(s.run):
            if r.gen>=r._out: r.end=s.now;s.free+=r.blocks;r.blocks=0;s.run.remove(r)
        s.pull()
def static(gpu):            # BAD: wait for whole batch, reserve worst case, whole prompts
    while not gpu.finished():
        if not gpu.running():
            for r in gpu.waiting():
                if not gpu.admit(r, reserve=True): break
        gpu.step()
def greedy(gpu):            # TEMPTING: refill every step, no headroom, whole prompts
    while not gpu.finished():
        for r in gpu.waiting():
            if not gpu.admit(r): break
        gpu.step()
def mk(head,budget):
    def good(gpu):          # GOOD
        gpu.set_prefill_budget(budget)
        while not gpu.finished():
            for r in gpu.waiting():
                spare = gpu.kv_free() - gpu.kv_need(r)
                if gpu.running() and spare < head * gpu.kv_total(): break
                gpu.admit(r)
            gpu.step()
    return good
def score(pol,seed,rate,n=300,ttft=2.0,tpot=.150):
    g=GPU(seed,rate,n);pol(g)
    assert g.free==BLOCKS and all(r.gen==r._out and r.end for r in g.all)
    T=[r.first-r.arrived for r in g.all];P=[(r.end-r.first)/(r.gen-1) for r in g.all]
    q=lambda x:st.quantiles(x,n=20)[18]
    ok=sum(a<=ttft and b<=tpot for a,b in zip(T,P))
    return dict(tok_s=sum(r.gen for r in g.all)/g.now,ttft50=st.median(T),ttft95=q(T),tpot95=q(P)*1e3,ok=100*ok/n,goodput=ok/g.now,maxstep=g.maxstep,pre=g.preempt,waste=g.wasted,batch=g.occ/g.busy,end=g.now)
if __name__=='__main__':
    print('KV bytes/token',KV,'blocks',BLOCKS,'tokens',BLOCKS*BLOCK)
    g=GPU(7,2,300);print('mean prompt',st.mean(r.prompt for r in g.all),'mean out',st.mean(r._out for r in g.all))
    P={'static':static,'greedy':greedy,'chunk only':mk(0,256),'headroom only':mk(.10,None),'good':mk(.10,256),'good b512':mk(.10,512)}
    for rate in map(float,sys.argv[1:] or ['1','1.5','2','2.5']):
        print('RATE',rate)
        for k,p in P.items():
            rs=[score(p,s,rate) for s in (7,8,9,10,11)]
            print(f'{k:14}',' '.join(f'{m}={st.mean(r[m] for r in rs):.2f}' for m in rs[0]),'| seed7 ok',round(rs[0]['ok'],1))
