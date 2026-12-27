# Running totals from the first minute, and a list of everything that changed since.
from itertools import accumulate
upto = [0] + list(accumulate(snow(s) for s in range(STEPS)))
changes = []
while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        changes.append((letter.step, letter.cm))
    else:
        total = upto[letter.high + 1] - upto[letter.low]
        for step, cm in changes:
            if letter.low <= step <= letter.high:
                total += cm
        answer(letter, total)
