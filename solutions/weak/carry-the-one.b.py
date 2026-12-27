# Blocks of four. Inside a block the carry is quick, but it still walks from block to block.
def build(board):
    n = board.wide
    b = [odd(x, board.less) for x in board.b]
    p = [odd(x, y) for x, y in zip(board.a, b)]
    g = [both(x, y) for x, y in zip(board.a, b)]
    answer = []
    carry = board.less
    for start in range(0, n, 4):
        end = min(n, start + 4)
        c = carry
        for i in range(start, end):
            answer.append(odd(p[i], c))
            c = either(g[i], both(p[i], c))
        makes, lets = g[start], p[start]
        for i in range(start + 1, end):
            makes = either(g[i], both(p[i], makes))
            lets = both(lets, p[i])
        carry = either(makes, both(lets, carry))
    return answer
