# Quick carries, but it only turns b round and forgets the one.
def join(left, right):
    return either(left[0], both(left[1], right[0])), both(left[1], right[1])

def build(board):
    n = board.wide
    b = [odd(x, board.less) for x in board.b]
    half = [odd(x, y) for x, y in zip(board.a, b)]
    row = [(both(x, y), h) for x, y, h in zip(board.a, b, half)]
    reach = 1
    while reach < n:
        row = [join(row[i], row[i - reach]) if i >= reach else row[i] for i in range(n)]
        reach *= 2
    return [half[0]] + [odd(half[i], row[i - 1][0]) for i in range(1, n)]
