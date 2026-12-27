# Each wheel hears only from the wheel it fed most strongly.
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
        inner = [f * (1 - out * out) for f, out in zip(fault, given[n + 1])]
        answer[n] = [[e * v for v in before] + [e] for e in inner]
        fault = [max([wheel[i] * e for wheel, e in zip(machine[n], inner)], key=abs) for i in range(len(before))]
    return answer
