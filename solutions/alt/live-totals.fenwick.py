tree = [0] * (STEPS + 1)
def add(i, x):
    i += 1
    while i <= STEPS:
        tree[i] += x
        i += i & -i
def upto(i):
    s = 0
    while i:
        s += tree[i]
        i -= i & -i
    return s
for s in range(STEPS):
    add(s, snow(s))
while is_open():
    wait()
    letter = take()
    if letter.kind == 'snow':
        note(letter)
        add(letter.step, letter.cm)
    else:
        answer(letter, upto(letter.high + 1) - upto(letter.low))
