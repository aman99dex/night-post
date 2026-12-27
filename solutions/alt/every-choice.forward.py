# Held-Karp textbook per round
while is_open():
    wait()
    r = take()
    hs = list(r.houses); n = len(hs); INF = float('inf')
    dp = [[INF]*n for _ in range(1<<n)]
    par = [[-1]*n for _ in range(1<<n)]
    for i in range(n): dp[1<<i][i] = STEPS[0][hs[i]]
    for mask in range(1<<n):
        for last in range(n):
            if not mask>>last & 1: continue
            c = dp[mask][last]
            if c == INF: continue
            for nx in range(n):
                if mask>>nx & 1: continue
                m2 = mask | 1<<nx
                v = c + STEPS[hs[last]][hs[nx]]
                if v < dp[m2][nx]:
                    dp[m2][nx] = v; par[m2][nx] = last
    full = (1<<n)-1
    last = min(range(n), key=lambda i: dp[full][i]+STEPS[hs[i]][0])
    order = []; mask = full
    while last != -1:
        order.append(hs[last]); p = par[mask][last]; mask ^= 1<<last; last = p
    answer(r, order[::-1])
