# Reads sign by sign. A stack holds what must still come.
def after(sign, stack):
    """All stacks that are possible after one more sign."""
    if not stack:
        return []
    top, rest = stack[-1], stack[:-1]
    if top == 'number' or top == 'digits':
        if sign.isdigit():
            return [rest + ('digits',)]
        return after(sign, rest) if top == 'digits' else []
    if top == 'place':
        return [rest + tuple(reversed(place[1:])) for place in PLACES if place[0] == sign]
    if top[0] == '[' and len(top) > 1:
        return [rest + (('more', top[1:-1]), top[1:-1])] if sign == '[' else []
    if top[0] == 'more':
        if sign == ',':
            return [stack + (top[1],)]
        return [rest] if sign == ']' else []
    return [rest] if top == sign else []

def begin(form):
    parts = list(form.name) + ['(']
    for i, kind in enumerate(form.takes):
        parts += [',', kind] if i else [kind]
    return tuple(reversed(parts + [')', '.']))

def follow(stacks, piece):
    for sign in piece:
        stacks = [new for stack in stacks for new in after(sign, stack)]
    return stacks

known = {}
while is_open():
    wait()
    errand = take()
    key = (errand.house, errand.list_no)
    if key not in known:
        known[key] = [begin(form) for form in tools(errand)]
    stacks = known[key]
    ended = False
    while not ended:
        for piece in offers(errand):
            new = follow(stacks, piece)
            if new:
                break
        write(errand, piece)
        stacks = new
        ended = piece.endswith('.')
    hand_in(errand)
