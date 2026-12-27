import random

from ledger import ask, compare, connect, fail, one_statement, plan, shown, steps

query = one_statement()
OLD = "SELECT town, COUNT(*) FROM letter WHERE strftime('%Y-%m', posted_at) = :month GROUP BY town"

db = connect()
db.execute('CREATE TABLE letter (id INTEGER PRIMARY KEY, town TEXT NOT NULL, posted_at TEXT NOT NULL)')
edges = ['2026-10-31 23:59', '2026-11-01 00:00', '2026-11-30 23:40', '2026-12-01 00:00', '2026-12-31 23:59', '2027-01-01 00:00',
         '2028-02-29 12:00', '2028-03-01 00:00', '2028-02-01 00:00', '2026-10-01 00:00', '2026-10-31 08:00', '2026-12-31 07:00']
rnd = random.Random(11)
rows = [('Fern Gate', t) for t in edges] + [
    (rnd.choice(['Fern Gate', 'Mill End', 'Long Acre', 'Stone Ford']),
     f'{rnd.randint(2024, 2028)}-{rnd.randint(1, 12):02}-{rnd.randint(1, 28):02} {rnd.randint(0, 23):02}:{rnd.randint(0, 59):02}') for _ in range(20_000)]
rnd.shuffle(rows)
db.executemany('INSERT INTO letter (town, posted_at) VALUES (?, ?)', rows)
db.execute('CREATE INDEX letter_by_time ON letter(posted_at)')
db.commit()

for month in ['2026-11', '2026-10', '2026-12', '2028-02']:
    names, got = ask(db, query, {'month': month})
    count = {}
    for town, at in rows:
        if at[:7] == month:
            count[town] = count.get(town, 0) + 1
    want = sorted(count.items(), key=lambda r: (-r[1], r[0]))
    why = ''
    if got != want and len(names) == 2:
        mine, off = sum(r[1] or 0 for r in got), sum(count.values())
        edge = [at for _, at in rows if at[:7] == month]
        why = f'Month {month} has {off} letters, you counted {mine}.'
        if mine < off:
            why += f' The first was posted at {min(edge)} and the last at {max(edge)}. Are both inside your range?'
        elif mine > off:
            why += ' Does your range reach into the next month?'
    compare(names, got, ['town', 'letters'], want, why)

args = {'month': '2026-11'}
lines = plan(db, query, args)
print(f'The counts are right. Steps of the old query: {steps(db, OLD, args):,}, steps of yours: {steps(db, query, args):,}. The plan of yours:', shown(lines), sep='\n')
if not any(line.startswith('SEARCH letter USING') and 'letter_by_time' in line for line in lines):
    fail('SCAN means it still reads every letter. The index knows posted_at as it is, not something computed from it.')
if steps(db, query, args) > steps(db, OLD, args) / 5:
    fail('The index is used, but your query still reads far more than one month. The range needs a lower and an upper end.')
print('Pim laughs, but kindly. Half-open ranges, from the start and up to the next start, are right for every month and every clock.')
