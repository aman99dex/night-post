# imbalance: a short far queue and a long near queue mean the price will run away from us: take now.
def cross(j):
    if j.waiting is not None: pull()
    send(j.far, j.lots, 'now')
def turn(j):
    if j.beats<=3:
        if j.waiting is not None: pull()
        send(j.far+(5 if j.side=='buy' else -5), j.lots,'now'); return
    im=j.near_lots/max(1,j.near_lots+j.far_lots)
    ahead=j.ahead if j.waiting==j.near else j.near_lots
    if im>0.75 and ahead>j.far_lots:
        cross(j)
    elif j.waiting is None:
        send(j.near,j.lots,'wait')
    elif j.waiting!=j.near:
        pull(); send(j.near,j.lots,'wait')
