# Give every place its own secret pattern of signs.
import random
signs = {}
def place(row, at):
    if at not in signs:
        signs[at] = [random.choice((-1, 1)) for _ in range(16)]
    return [x * s for x, s in zip(row, signs[at])]
