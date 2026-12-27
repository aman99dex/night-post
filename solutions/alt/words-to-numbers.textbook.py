# Two plain passes, repeated until no branch is out of reach.
def value(text):
    return int(text[1:]) if text[0] == 'r' else int(text)

def places(lines, wide):
    where, at = {}, 0
    for i, line in enumerate(lines):
        if line[-1] == ':':
            where[line[:-1]] = at
        else:
            at += 2 if i in wide else 1
    return where

def write(lines, where, wide):
    words, short = [], []
    for i, line in enumerate(lines):
        if line[-1] == ':':
            continue
        part = line.split()
        op = part[0]
        if op == 'jump':
            words.append(OPS[op] * 4096 + (where[part[1]] - len(words) - 1) % 4096)
        elif op == 'beq' or op == 'bne':
            head = value(part[1]) * 512 + value(part[2]) * 64
            if i in wide:
                words.append(OPS['bne' if op == 'beq' else 'beq'] * 4096 + head + 1)
                words.append(OPS['jump'] * 4096 + (where[part[3]] - len(words) - 1) % 4096)
            else:
                far = where[part[3]] - len(words) - 1
                if far < -32 or far > 31:
                    short.append(i)
                words.append(OPS[op] * 4096 + head + far % 64)
        else:
            word = OPS[op] * 4096
            if len(part) > 1:
                word += value(part[1]) * 512
            if len(part) > 2:
                word += value(part[2]) * 64
            if len(part) > 3:
                word += value(part[3]) % 64
            words.append(word)
    return words, short

while is_open():
    wait()
    roll = take()
    wide = set()
    while True:
        words, short = write(roll.lines, places(roll.lines, wide), wide)
        if not short:
            break
        for i in short:
            wide.add(i)
    hand_in(roll, words)
