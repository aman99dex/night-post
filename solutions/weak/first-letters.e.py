# The right stair, but the steps do not count. Each answer walks to the end of every name that fits.
foot = {}

def carve(name):
    step = foot
    for letter in name:
        step = step.setdefault(letter, {})
    step["end"] = step.get("end", 0) + 1

def names_from(step):
    total = 0
    for letter, below in step.items():
        total += below if letter == "end" else names_from(below)
    return total

def count(step, beginning, i):
    if i == len(beginning):
        return names_from(step)
    if beginning[i] == "?":
        return sum(count(s, beginning, i + 1) for letter, s in step.items() if letter != "end")
    if beginning[i] in step:
        return count(step[beginning[i]], beginning, i + 1)
    return 0

while is_open():
    wait()
    climber = take()
    carve(climber.name)
    answer(climber, count(foot, climber.looks_for, 0))
