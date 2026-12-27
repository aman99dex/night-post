# Everything is good, except that cart sizes are tried one by one.
running = [0]
clean = []
steps = {}
row = []
last = {}
start = 0
total = 0

def catch_up():
    global start, total
    while len(clean) < len(BELT):
        i = len(clean)
        crate = BELT[i]
        total += crate.weight
        running.append(total)
        seen = last.get(crate.label, -1)
        if seen >= start:
            start = seen + 1
        last[crate.label] = i
        clean.append(i - start + 1)
        while row and row[-1][1] < crate.height:
            j = row.pop()[0]
            steps[j] = i - j
        row.append((i, crate.height))

def best_pair(crates, limit):
    i, j = 0, len(crates) - 1
    light, heavy = crates[i], crates[j]
    best, pair = 0, None
    while i < j:
        t = light + heavy
        if t <= limit:
            if t > best:
                best, pair = t, (i, j)
            i += 1
            light = crates[i]
        else:
            j -= 1
            heavy = crates[j]
    return pair

def smallest(letter):
    size = max(letter.heaviest, -(-letter.total // letter.days))
    while trial(letter, size) > letter.days:
        size += 1
    return size

while is_open():
    wait()
    letter = take()
    catch_up()
    kind = letter.kind
    if kind == "total":
        answer(letter, running[letter.last + 1] - running[letter.first])
    elif kind == "clean":
        answer(letter, clean[letter.crate])
    elif kind == "taller":
        answer(letter, steps[letter.crate])
    elif kind == "pair":
        i, j = best_pair(letter.crates, letter.load)
        load(letter, i, j)
    else:
        answer(letter, smallest(letter))
