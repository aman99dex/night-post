# Right for every dial, but each wheel asks all the wheels after it again from the beginning.
import math

def blame(machine, marks, truth):
    given = [marks]
    for layer in machine:
        before = given[-1]
        given.append([math.tanh(sum(d * v for d, v in zip(wheel, before)) + wheel[-1]) for wheel in layer])

    def fault(n, j):
        if n == len(machine) - 1:
            f = 2 * (given[-1][0] - truth)
        else:
            f = sum(wheel[j] * fault(n + 1, k) for k, wheel in enumerate(machine[n + 1]))
        out = given[n + 1][j]
        return f * (1 - out * out)

    answer = []
    for n in range(len(machine)):
        rows = []
        for j in range(len(machine[n])):
            e = fault(n, j)
            rows.append([e * v for v in given[n]] + [e])
        answer.append(rows)
    return answer
