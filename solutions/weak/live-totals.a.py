# Running totals, built again after every change.
from itertools import accumulate
upto = None
while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        upto = None
    else:
        if upto is None:
            upto = [0] + list(accumulate(snow(s) for s in range(STEPS)))
        answer(letter, upto[letter.high + 1] - upto[letter.low])
