# Two facts about every place, and about every block of places:
#   makes: it sends a one to the left, whatever comes in from the right
#   lets:  it passes on a one that comes in from the right
def join(left, right):
    """Two blocks side by side are one block again."""
    makes = either(left[0], both(left[1], right[0]))
    lets = both(left[1], right[1])
    return makes, lets


def build(board):
    less = board.less
    n = board.wide
    # Taking away: turn every digit of b round, and add one more.
    b = [odd(x, less) for x in board.b]
    half = [odd(x, y) for x, y in zip(board.a, b)]
    row = [(both(x, y), h) for x, y, h in zip(board.a, b, half)]

    # After each round, block i reaches twice as far to the right.
    reach = 1
    while reach < n:
        row = [join(row[i], row[i - reach]) if i >= reach else row[i] for i in range(n)]
        reach *= 2

    # Now every place knows its carry at once.
    answer = [odd(half[0], less)]
    for i in range(1, n):
        makes, lets = row[i - 1]
        answer.append(odd(half[i], either(makes, both(lets, less))))
    return answer
