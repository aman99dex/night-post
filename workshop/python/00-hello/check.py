import sys

import task

bad = 0
for names, want in [(['Bram'], 'To: Bram'), (['Bram', 'Nell'], 'To: Bram, Nell'), (['Pim', 'Joss', 'Agnes'], 'To: Pim, Joss, Agnes')]:
    got = task.address(names)
    if got != want:
        bad = 1
        print(f'address({names}) returned {got!r}, but it should return {want!r}')
sys.exit(bad)
