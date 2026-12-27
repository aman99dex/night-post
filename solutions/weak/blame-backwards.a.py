# Sends the fault back along the dials, but forgets the squeeze.
import math

def blame(machine, marks, truth):
    given = [marks]
    for layer in machine:
        before = given[-1]
        given.append([math.tanh(sum(d * v for d, v in zip(wheel, before)) + wheel[-1]) for wheel in layer])
    answer = [None] * len(machine)
    fault = [2 * (given[-1][0] - truth)]
    for n in range(len(machine) - 1, -1, -1):
        before = given[n]
        answer[n] = [[e * v for v in before] + [e] for e in fault]
        fault = [sum(wheel[i] * e for wheel, e in zip(machine[n], fault)) for i in range(len(before))]
    return answer
