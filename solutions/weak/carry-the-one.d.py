# Every place works out its own carry from all the places before it, with no help from the others.
def tree(gate, wires):
    while len(wires) > 1:
        wires = [gate(wires[i], wires[i + 1]) if i + 1 < len(wires) else wires[i] for i in range(0, len(wires), 2)]
    return wires[0]

def build(board):
    n = board.wide
    b = [odd(x, board.less) for x in board.b]
    p = [odd(x, y) for x, y in zip(board.a, b)]
    g = [both(x, y) for x, y in zip(board.a, b)]
    answer = [odd(p[0], board.less)]
    for i in range(1, n):
        ways = [tree(both, [board.less] + p[:i])]
        for k in range(i):
            ways.append(tree(both, [g[k]] + p[k + 1:i]))
        answer.append(odd(p[i], tree(either, ways)))
    return answer
