import random

from ledger import ask, compare, connect, one_statement

query = one_statement()


def look(offices, letters):
    db = connect()
    db.executescript('''
        CREATE TABLE office (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE letter (id INTEGER PRIMARY KEY, office_id INTEGER NOT NULL REFERENCES office(id), late INTEGER NOT NULL);''')
    db.executemany('INSERT INTO office VALUES (?, ?)', offices)
    db.executemany('INSERT INTO letter (office_id, late) VALUES (?, ?)', letters)
    names, got = ask(db, query)
    count = lambda i: (sum(o == i for o, _ in letters), sum(late for o, late in letters if o == i))
    every = [(i, name, *count(i)) for i, name in offices]
    want = sorted((r for r in every if r[3] >= 3), key=lambda r: (-r[3], r[0]))
    why = ''
    if len(names) == 4:
        rows, right = {r[0]: r for r in got}, {r[0]: r for r in want}
        for i, name, all_, late in every:
            r = rows.get(i)
            if r and i not in right:
                why = f'Office {i} ({name}) has {late} late letters of {all_}. That is not enough for this list.' + (
                    ' Two offices with the same name were put together.' if r[2] > all_ else '')
            elif r and i in right and r[2] == late != all_:
                why = f'Office {i} ({name}): letters should count all {all_} letters. Only the late ones are left. Which line removed the others?'
            elif r and i in right and r[3] == all_ != late:
                why = f'Office {i} ({name}): late counts all {all_} letters. COUNT counts every value that is not NULL, and 0 is a value.'
            elif r and i in right and r[2] > all_:
                why = f'Office {i} ({name}) shows more letters than it has. Were two offices with the same name put together?'
            if why:
                break
    compare(names, got, ['id', 'name', 'letters', 'late'], want, why)


look([(1, 'Mill End'), (2, 'Fern Gate'), (3, 'Mill End'), (4, 'Long Acre'), (5, 'Stone Ford')],
     [(1, 1), (1, 1), (1, 0), (2, 1), (2, 1), (2, 1), (2, 0), (2, 0), (3, 1), (3, 0), (4, 1), (4, 1), (4, 1), (4, 1), (4, 0), (5, 0), (5, 0), (5, 0)])
rnd = random.Random(4)
look([(i, rnd.choice(['Mill End', 'Fern Gate', 'Long Acre'])) for i in range(1, 60)],
     [(rnd.randint(1, 59), int(rnd.random() < 0.4)) for _ in range(400)])
print('Joss has his list. WHERE filters rows, HAVING filters groups. You can also write COUNT(*) FILTER (WHERE late = 1).')
