# Nudges only the last row of dials, and says the others did nothing wrong.
import math

def blame(machine, marks, truth):
    values = marks
    for layer in machine:
        before = values
        values = [math.tanh(sum(d * v for d, v in zip(wheel, values)) + wheel[-1]) for wheel in layer]
    e = 2 * (values[0] - truth) * (1 - values[0] ** 2)
    answer = [[[0.0] * len(wheel) for wheel in layer] for layer in machine]
    answer[-1] = [[e * v for v in before] + [e]]
    return answer
