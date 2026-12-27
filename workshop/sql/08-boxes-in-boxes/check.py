import random

from ledger import ask, compare, connect, one_statement

query = one_statement()


def look(boxes, start):
    db = connect()
    db.execute('CREATE TABLE box (id INTEGER PRIMARY KEY, inside INTEGER, name TEXT NOT NULL)')
    db.execute('CREATE INDEX box_by_inside ON box(inside)')
    db.executemany('INSERT INTO box VALUES (?, ?, ?)', boxes)
    names, got = ask(db, query, {'box': start}, f'The list for box {start}.' + (' Box 7 stands in box 9, and box 9 stands in box 7.' if start == 7 else ''))
    children = {}
    for i, inside, _ in boxes:
        children.setdefault(inside, []).append(i)
    seen, wait = {start}, [start]
    while wait:
        new = [c for c in children.get(wait.pop(), []) if c not in seen]
        seen.update(new)
        wait += new
    want = sorted((i, name) for i, _, name in boxes if i in seen)
    why = ''
    if len(names) == 2 and got != want:
        gone, extra = sorted(set(want) - set(got)), sorted(set(got) - set(want))
        inside = {i: p for i, p, _ in boxes}
        if gone and gone[0][0] != start:
            deep, at = 0, gone[0][0]
            while at != start:
                at, deep = inside[at], deep + 1
            why = f'Box {gone[0][0]} is missing. Levels below box {start}: {deep}.'
        elif gone:
            why = f'Box {start} itself is missing. It leaves the house too.'
        elif extra:
            why = f'Box {extra[0][0]} is on the list, but it is not inside box {start}.'
        elif len(set(got)) < len(got):
            why = 'A box is on the list more than once.'
    if got != want:
        print(f'The list for box {start}.')
    compare(names, got, ['id', 'name'], want, why)


shelf = [(1, None, 'attic'), (2, 1, 'maps'), (3, 1, 'letters'), (4, 2, 'sea maps'), (5, 4, 'one torn map'), (6, None, 'cellar'),
         (7, 9, 'keys'), (8, 7, 'small keys'), (9, 7, 'spare keys'), (10, 6, 'coal book')]
look(shelf, 1)
look(shelf, 5)
look(shelf, 7)
rnd = random.Random(8)
look([(i, i - 1 if i > 1 else None, f'box {i}') for i in range(1, 1201)], 100)
look([(i, rnd.randint(1, 3000), f'box {i}') for i in range(1, 3001)], 17)
print('Corvin has the lists. Note for later: UNION compares whole rows. If you add a depth column, the rows of a loop all differ,')
print('and UNION does not stop it any more. Then carry a path or a highest depth, or use CYCLE in PostgreSQL.')
