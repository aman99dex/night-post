from sim import *
def static_nores(gpu):
    while not gpu.finished():
        if not gpu.running():
            for r in gpu.waiting():
                if not gpu.admit(r): break
        gpu.step()
def cont_res(gpu):
    while not gpu.finished():
        for r in gpu.waiting():
            if not gpu.admit(r,reserve=True): break
        gpu.step()
def tab(P,rates,seeds):
    for rate in rates:
        print('RATE',rate)
        for k,p in P.items():
            rs=[score(p,s,rate) for s in seeds]
            print(f'  {k:22}',' '.join(f'{m}={st.mean(r[m] for r in rs):.2f}' for m in ('tok_s','ttft50','ttft95','tpot95','ok','goodput','maxstep','pre','waste','batch')),f"ok_range={min(r['ok'] for r in rs):.0f}-{max(r['ok'] for r in rs):.0f}")
print('TUNE seeds 1-5'); tab({f'h{h} b{b}':mk(h,b) for h in (0,.02,.05,.1) for b in (128,256,512)},[2.5,3.0],range(1,6))
print('HELD-OUT seeds 101-120'); tab({'static+reserve':static,'static paged':static_nores,'continuous+reserve':cont_res,'greedy whole prompt':greedy,'chunk256 h0':mk(0,256),'chunk256 h.02':mk(.02,256),'chunk256 h.10':mk(.1,256)},[1.0,2.0,2.5,3.0],range(101,121))
