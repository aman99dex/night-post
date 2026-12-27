# Fits once from the history, waits out a break of four spreads, then fits again.
import math
class M: pass
st={}
def fit(h):
    n=len(h); ma=sum(a for a,b in h)/n; mb=sum(b for a,b in h)/n
    sxy=sum((a-ma)*(b-mb) for a,b in h); sxx=sum((b-mb)**2 for a,b in h)
    beta=sxy/sxx; al=ma-beta*mb
    sd=math.sqrt(sum((a-al-beta*b)**2 for a,b in h)/n)
    return beta,al,sd
minute=0
while is_open():
    minute+=1
    for p in next_minute():
        s=st.get(p.name)
        if s is None:
            s=st[p.name]=M(); s.beta,s.al,s.sd=fit(history(p)); s.dead=0; s.pos=0
        z=(p.a-s.al-s.beta*p.b)/max(s.sd,1)
        if s.dead:
            s.dead-=1
            if not s.dead: s.beta,s.al,s.sd=fit(history(p))
            continue
        want=s.pos
        if abs(z)>4: s.dead=240; want=0
        elif s.pos==0:
            if z>1.5: want=-1
            elif z<-1.5: want=1
        elif s.pos*z>=0: want=0
        if want!=s.pos:
            s.pos=want; hold(p,want*100,-round(want*100*s.beta))
