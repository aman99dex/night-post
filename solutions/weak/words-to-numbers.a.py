OTHER = {'beq': 'bne', 'bne': 'beq'}

def number(text):
    return int(text.replace('r', ''))

# Two passes, one word for every step. Nothing looks at how far a branch reaches.
def assemble(lines):
    where, at = {}, 0
    for line in lines:
        if line.endswith(':'):
            where[line[:-1]] = at
        else:
            at += 1
    words = []
    for line in lines:
        if line.endswith(':'):
            continue
        op, *rest = line.split()
        if op == 'jump':
            words.append(OPS[op] << 12 | where[rest[0]] - len(words) - 1 & 4095)
            continue
        if op in OTHER:
            rest[2] = str(where[rest[2]] - len(words) - 1)
        d, a, n = ([number(x) for x in rest] + [0, 0, 0])[:3]
        words.append(OPS[op] << 12 | d << 9 | a << 6 | n & 63)
    return words

while is_open():
    wait()
    roll = take()
    hand_in(roll, assemble(roll.lines))
