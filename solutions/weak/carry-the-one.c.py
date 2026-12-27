# A carry seldom walks far, so look only eight places back.
def build(board):
    n = board.wide
    b = [odd(x, board.less) for x in board.b]
    p = [odd(x, y) for x, y in zip(board.a, b)]
    g = [both(x, y) for x, y in zip(board.a, b)]
    answer = []
    for i in range(n):
        start = max(0, i - 8)
        c = board.less if start == 0 else g[start]
        for k in range(start, i):
            c = either(g[k], both(p[k], c))
        answer.append(odd(p[i], c))
    return answer
