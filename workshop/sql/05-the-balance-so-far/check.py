import random

from ledger import ask, compare, connect, one_statement

query = one_statement()
FROM = '2026-12-01'


def look(entries):
    db = connect()
    db.execute('CREATE TABLE entry (id INTEGER NOT NULL UNIQUE, office TEXT NOT NULL, day TEXT NOT NULL, coins INTEGER NOT NULL)')
    db.executemany('INSERT INTO entry VALUES (?, ?, ?, ?)', entries)
    names, got = ask(db, query, {'from': FROM})
    book = sorted((office, day, i, coins) for i, office, day, coins in entries)
    till, want = {}, []
    for office, day, i, coins in book:
        till[office] = till.get(office, 0) + coins
        want.append((office, day, i, coins, till[office]))
    want = [r for r in want if r[1] >= FROM]
    why = ''
    if len(names) == 5 and [r[:4] for r in got] == [r[:4] for r in want]:
        for mine, right in zip(got, want):
            if mine[4] == right[4]:
                continue
            office, day, i, _ = right[:4]
            old = sum(c for o, d, _, c in book if o == office and d < FROM)
            tie = [r for r in book if r[0] == office and r[1] == day]
            if len({r[4] for r in got if r[:2] == right[:2]}) < len({r[4] for r in want if r[:2] == right[:2]}):
                why = f'Entry {i}: {len(tie)} entries of {office} share the day {day}, and they share one balance too. For your window they are the same moment.'
                if old:
                    why += f'\nAlso, {office} had {old} coins before {FROM}.'
            elif old and mine[4] == right[4] - old:
                why = f'Entry {i}: {office} had {old} coins before {FROM}. Your window never saw them, because WHERE runs first.'
            elif len(tie) > 1:
                why = f'Entry {i}: {len(tie)} entries of {office} share the day {day}. The smaller id comes first, but your window does not know that.'
            else:
                why = f'Entry {i}: is each office counted for itself?'
            break
    compare(names, got, ['office', 'day', 'id', 'coins', 'balance'], want, why)


look([(9, 'Fern Gate', '2026-12-02', -5), (3, 'Fern Gate', '2026-12-02', 20), (1, 'Fern Gate', '2026-11-28', 100), (7, 'Fern Gate', '2026-12-02', 7),
      (4, 'Mill End', '2026-12-01', 50), (8, 'Mill End', '2026-12-04', -30), (2, 'Mill End', '2026-12-04', 10), (5, 'Fern Gate', '2026-12-05', 1)])
rnd = random.Random(5)
look([(i, rnd.choice(['Fern Gate', 'Mill End', 'Long Acre']), rnd.choice(['2026-10-31', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-09', '2027-01-01']),
       rnd.randint(-50, 90)) for i in rnd.sample(range(1, 3000), 300)])
print('Agnes says: probably right. The default window frame puts all rows with an equal sort value together (RANGE, not ROWS).')
print('A sort without ties, such as day and then id, makes the question go away in SQLite and in PostgreSQL.')
