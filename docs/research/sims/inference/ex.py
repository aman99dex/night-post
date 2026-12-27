from math import ceil
KV=147456
print('KV 32k ctx GiB',KV*32768/2**30,'H100 seqs@2048',(80e9*.92-16.381e9)/(KV*2048), 'budget GB',80*.92-16.381)
print('06B KV',2*28*8*128*2)
print('H100 decode',3350/16.381,'8k ctx',3350e9/(16.381e9+KV*8192),'B=32@2k',32*3350e9/(16.381e9+32*KV*2048))
print('L4 b1 floor ms',16.381/300*1e3)
print('MM1',[(r,round(10/(1-r))) for r in(.5,.8,.9,.95,.99)])
print('prefill 2000 tok H100 ms',2*8.19e9*2000/989e12*1e3)
def hpa(metric,start=4,cap=50,load=600,target=.7,lag=60,sync=15,T=900):
    pods=start;pend=[];q=0;worst=0;log=[];clear=None
    for t in range(T):
        pods+=sum(n for a,n in pend if a==t);pend=[x for x in pend if x[0]>t]
        served=min(q+load,pods*cap);q+=load-served;worst=max(worst,q/(pods*cap))
        if t and q==0 and clear is None:clear=t
        if t%sync==0:
            u=served/(pods*cap) if metric=='cpu' else load/(pods*cap)
            want=ceil(pods*u/target) if abs(u/target-1)>.1 else pods
            tot=pods+sum(n for _,n in pend)
            if want>tot:pend.append((t+lag,want-tot));log.append((t,want))
    return pods,round(worst,1),clear,log
for m in('cpu','rps'):print('HPA',m,hpa(m))
print('HPA prewarmed 18',hpa('cpu',start=18))
def ff(it,c=10):
    b=[]
    for x in it:
        for i in range(len(b)):
            if b[i]+x<=c:b[i]+=x;break
        else:b.append(x)
    return len(b),b
i=[3]*4+[7]*4;print('FF',ff(i),'FFD',ff(sorted(i,reverse=True)))
print('burn',.02*720/1,.05*720/6,.1*720/72, '1% err 99.9 days',30/10)
a,k,c=.8,4,.1
for a in(.8,.3):print('spec',a,(1-a**(k+1))/(1-a),(1-a**(k+1))/((1-a)*(k*c+1)))
print('cost/M tok $1/h @300tok/s',1/(300*3600)*1e6,'@87',1/(87*3600)*1e6)
print('paper check L4 qwen2.5-7b floor')
