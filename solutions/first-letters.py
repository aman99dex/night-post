class Step:
    def __init__(self):
        self.count = 0
        self.next = {}

foot = Step()

def carve(name):
    step = foot
    for letter in name:
        if letter not in step.next:
            step.next[letter] = Step()
        step = step.next[letter]
        step.count += 1

def count(step, beginning, i):
    if i == len(beginning):
        return step.count
    if beginning[i] == "?":
        return sum(count(s, beginning, i + 1) for s in step.next.values())
    if beginning[i] in step.next:
        return count(step.next[beginning[i]], beginning, i + 1)
    return 0

while is_open():
    wait()
    climber = take()
    carve(climber.name)
    answer(climber, count(foot, climber.looks_for, 0))
