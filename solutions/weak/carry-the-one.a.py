# Turns b round and adds one. The carry still walks from place to place.
def build(board):
    answer = []
    carry = board.less
    for a, b in zip(board.a, board.b):
        b = odd(b, board.less)
        half = odd(a, b)
        answer.append(odd(half, carry))
        carry = either(both(a, b), both(half, carry))
    return answer
