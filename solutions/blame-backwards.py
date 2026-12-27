import math

def blame(machine, marks, truth):
    # forward: keep what every wheel gave
    given = [marks]
    for layer in machine:
        before = given[-1]
        given.append([math.tanh(sum(d * v for d, v in zip(wheel, before)) + wheel[-1])
                      for wheel in layer])

    # backward: the fault of each wheel comes from the wheels it fed
    answer = [None] * len(machine)
    fault = [2 * (given[-1][0] - truth)]
    for n in range(len(machine) - 1, -1, -1):
        before = given[n]
        # what the fault is before the squeeze
        inner = [f * (1 - out * out) for f, out in zip(fault, given[n + 1])]
        answer[n] = [[e * v for v in before] + [e] for e in inner]
        fault = [0.0] * len(before)
        for wheel, e in zip(machine[n], inner):
            for i in range(len(before)):
                fault[i] += wheel[i] * e
    return answer
