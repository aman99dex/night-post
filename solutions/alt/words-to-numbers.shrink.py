OTHER = {'beq': 'bne', 'bne': 'beq'}

def number(text):
    return int(text.replace('r', ''))

def word(op, d=0, a=0, n=0):
    return OPS[op] << 12 | d << 9 | a << 6 | n & 63

def assemble(lines):
    # what each line is, and which line each label stands before
    steps, before = [], {}
    for line in lines:
        if line.endswith(':'):
            before[line[:-1]] = len(steps)
        else:
            steps.append(line.split())
    branches = [i for i, s in enumerate(steps) if s[0] in OTHER]
    # start with two words for each branch. Narrow what can reach, until nothing changes
    size = [2 if s[0] in OTHER else 1 for s in steps]
    while True:
        at, total = [], 0
        for n in size:
            at.append(total)
            total += n
        far = [i for i in branches if size[i] == 2 and -32 <= at[before[steps[i][3]]] - at[i] - 1 <= 31]
        if not far:
            break
        for i in far:
            size[i] = 1
    # now every address is known
    words = []
    for i, (op, *rest) in enumerate(steps):
        here = len(words)
        if op == 'jump':
            words.append(OPS['jump'] << 12 | at[before[rest[0]]] - here - 1 & 4095)
        elif op in OTHER:
            d, a, goal = number(rest[0]), number(rest[1]), at[before[rest[2]]]
            if size[i] == 1:
                words.append(word(op, d, a, goal - here - 1))
            else:
                words.append(word(OTHER[op], d, a, 1))
                words.append(OPS['jump'] << 12 | goal - here - 2 & 4095)
        else:
            words.append(word(op, *[number(x) for x in rest]))
    return words

while is_open():
    wait()
    roll = take()
    hand_in(roll, assemble(roll.lines))
