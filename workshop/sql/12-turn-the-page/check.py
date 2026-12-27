import random
import re

from ledger import ask, compare, connect, fail, one_statement, plan, shown, steps

query = one_statement()
HEADS = ['id', 'posted_at', 'name']
START = {'seen': 0, 'last_at': '9999-12-31 23:59', 'last_id': 9_223_372_036_854_775_807}
order = lambda r: (r[1], r[0])


def ledger(rows):
    db = connect()
    db.execute('CREATE TABLE letter (id INTEGER PRIMARY KEY, posted_at TEXT NOT NULL, name TEXT NOT NULL)')
    db.executemany('INSERT INTO letter VALUES (?, ?, ?)', rows)
    db.execute('CREATE INDEX letter_by_time ON letter(posted_at, id)')
    db.commit()
    return db


def walk(rows, size, new):
    db, args, shown_before, page = ledger(rows), {**START, 'size': size}, {}, 0
    right = sorted(rows, key=order, reverse=True)
    next_id = max(r[0] for r in rows) + 1
    while True:
        page += 1
        names, got = ask(db, query, args)
        want = right[(page - 1) * size:page * size]
        why = ''
        if got != want and len(names) == 3:
            again = [r for r in got if r[0] in shown_before]
            gone = [r for r in want if r not in got]
            if again:
                why = f'Page {page}: letter {again[0][0]} was already on page {shown_before[again[0][0]]}.' + (' New letters came in on top since then.' if new else '')
            elif gone:
                why = f'Page {page}: letter {gone[0][0]} is skipped. It was posted at {gone[0][1]}. The last letter on the page before was {args["last_id"]}, posted at {args["last_at"]}.'
                if page == 1:
                    why = 'This is the very first page.'
            print(f'Page {page}, {size} letters on a page.')
        compare(names, got, HEADS, want, why)
        if not got:
            return
        shown_before.update((r[0], page) for r in got)
        args.update(seen=args['seen'] + len(got), last_at=got[-1][1], last_id=got[-1][0])
        for _ in range(new):
            db.execute('INSERT INTO letter VALUES (?, ?, ?)', (next_id, '2026-12-27 08:00', 'new'))
            next_id += 1


names = ['Bram', 'Nell', 'Pim', 'Agnes', 'Joss', 'Isolde', 'Corvin']
rnd = random.Random(12)
# ids out of step with the time, as after an import
small = [(i, f'2026-12-26 {hour}:00', name) for i, hour, name in zip([4, 1, 7, 2, 6, 3, 5], [20, 21, 21, 21, 22, 22, 23], names)]
walk(small, 2, 0)
walk(small, 3, 1)
many = [(i, f'2026-12-{rnd.randint(1, 26):02} {rnd.randint(6, 9):02}:00', rnd.choice(names)) for i in rnd.sample(range(1, 5000), 500)]
walk(many, 20, 3)

big = [(i, f'20{10 + i // 1500}-{i // 125 % 12 + 1:02}-{i // 5 % 25 + 1:02} 08:00', 'x') for i in range(20_000)]
db, right = ledger(big), sorted(big, key=order, reverse=True)
cost = []
for seen in (0, 20 * 699):
    last = right[seen - 1] if seen else (START['last_id'], START['last_at'])
    args = {'size': 20, 'seen': seen, 'last_id': last[0], 'last_at': last[1]}
    cost.append(steps(db, query, args))
print(f'Every page is right. Page 1 costs {cost[0]:,} steps, page 700 costs {cost[1]:,}. The plan:', shown(plan(db, query, args)), sep='\n')
if cost[1] > 1000 + 3 * cost[0]:
    fail('Page 700 still walks past all the pages before it. The plan should start with SEARCH: then SQLite jumps to its place in the index.',
         *(['A special case for the first page, with OR in the WHERE part, prevents that. The first page needs none.'] if re.search(r'\bOR\b', query, re.I)
           else ['For that, posted_at has to stand alone on its side of the comparison.'] if 'OFFSET' not in query.upper() else []))
print('Nobody sees a letter twice. What you gave up: "jump to page 700" needs OFFSET. Most lists only ever need "next".')
