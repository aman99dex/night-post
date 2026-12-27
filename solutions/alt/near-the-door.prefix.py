# One shelf book per path: first the names, then the values.
rule = {}

def find(ask):
    if ask.path in rule:
        key = (ask.path, tuple(getattr(ask, n) for n in rule[ask.path]))
        for place in (ask.port, ISLAND):
            page = look(place, key)
            if page is not None:
                if place == ISLAND:
                    keep(ask.port, key, page, page.good_for - page.age)
                return page
    page = bring(ask)
    rule[ask.path] = page.used
    if page.good_for > 0:
        key = (ask.path, tuple(getattr(ask, n) for n in page.used))
        keep(ISLAND, key, page, page.good_for)
        keep(ask.port, key, page, page.good_for)
    return page

while is_open():
    note = next_note()
    if note.kind == 'changed':
        for place in list(range(PORTS)) + [ISLAND]:
            wipe(place, note.path)
        continue
    give(note, find(note))
