# Kogge-Stone
def build(board):
    n = board.wide
    b = [odd(x, board.less) for x in board.b]
    G = [board.less] + [both(x, y) for x, y in zip(board.a, b)]
    P = [None] + [odd(x, y) for x, y in zip(board.a, b)]
    h = P[1:]
    d = 1
    while d <= n:
        g, p = G[:], P[:]
        for i in range(d, n + 1):
            g[i] = either(G[i], both(P[i], G[i - d]))
            if P[i - d] is not None:
                p[i] = both(P[i], P[i - d])
            else:
                p[i] = None
        G, P = g, p
        d *= 2
    return [odd(h[i], G[i]) for i in range(n)]
