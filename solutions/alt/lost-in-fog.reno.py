# slow start, then one more for each round; a timer for every message

RTO = 6200
cwnd = 1.0
ssthresh = 64
sent_at = {}
resend = []
next_new = 0
recover = 0

def on_loss(when):
    global cwnd, ssthresh, recover
    if when < recover:
        return
    ssthresh = max(cwnd / 2, 2)
    cwnd = ssthresh
    recover = clock()

while is_open():
    while len(sent_at) < int(cwnd) and (resend or next_new < MESSAGES):
        if resend:
            n = resend.pop()
        else:
            n = next_new
            next_new += 1
        send(n)
        sent_at[n] = clock()
    oldest = next(iter(sent_at.values())) if sent_at else clock()
    ack = listen(max(1, oldest + RTO - clock()))
    if ack is None:
        while sent_at:
            n, t = next(iter(sent_at.items()))
            if clock() - t < RTO:
                break
            del sent_at[n]
            resend.append(n)
            on_loss(t)
        continue
    if ack not in sent_at:
        continue
    while True:
        n, t = next(iter(sent_at.items()))
        del sent_at[n]
        if n == ack:
            break
        resend.append(n)
        on_loss(t)
    if cwnd < ssthresh:
        cwnd += 1
    else:
        cwnd += 1 / cwnd
