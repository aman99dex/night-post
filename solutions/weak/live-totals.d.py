# Running totals, repaired from the changed step upward.
from itertools import accumulate
upto = [0] + list(accumulate(snow(s) for s in range(STEPS)))
while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        for i in range(letter.step + 1, STEPS + 1):
            upto[i] += letter.cm
    else:
        answer(letter, upto[letter.high + 1] - upto[letter.low])
