def read_rule(rule):
    """'ab*c' becomes [('a', ''), ('b', '*'), ('c', '')]."""
    parts = []
    for c in rule:
        if c in '*+?':
            parts[-1] = (parts[-1][0], c)
        else:
            parts.append((c, ''))
    return parts

def enter(places, i, parts):
    """Stand at part i, and also behind it if it may be left out."""
    while i not in places:
        places.add(i)
        if i == len(parts) or parts[i][1] not in ('*', '?'):
            return
        i += 1

def fits(letter, parts):
    places = set()   # all places in the rule where we could be now
    enter(places, 0, parts)
    for i in range(letter.size):
        if len(parts) in places:
            return True
        c = look(letter, i)
        after = set()
        enter(after, 0, parts)   # the rule may also begin here
        for p in places:
            want, mark = parts[p]
            if want == c or want == '.':
                if mark in ('*', '+'):
                    after.add(p)
                enter(after, p + 1, parts)
        places = after
    return len(parts) in places

while is_open():
    wait()
    letter = take()
    answer(letter, fits(letter, read_rule(letter.rule)))
