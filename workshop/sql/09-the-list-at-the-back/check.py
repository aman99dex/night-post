import random
import re
import sqlite3

from ledger import connect, fail, plan, shown, statements, steps

db = connect()
db.executescript('''
    CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE letter (id INTEGER PRIMARY KEY, code TEXT NOT NULL, customer_id INTEGER NOT NULL REFERENCES customer(id),
                         day TEXT NOT NULL, weight INTEGER NOT NULL);''')
rnd = random.Random(9)
db.executemany('INSERT INTO customer VALUES (?, ?)', [(i, f'customer {i}') for i in range(1, 1001)])
codes = rnd.sample(range(100_000, 999_999), 20_000)
db.executemany('INSERT INTO letter (code, customer_id, day, weight) VALUES (?, ?, ?, ?)',
               [(f'NP-{code}', rnd.randint(1, 1000), f'2026-{rnd.randint(1, 12):02}-{rnd.randint(1, 28):02}', rnd.randint(5, 900)) for code in codes])
db.commit()

jobs = list(zip(['1. one code', '2. one customer'], statements('queries.sql'), [{'code': f'NP-{codes[7777]}'}, {'customer': 500}]))
before = [steps(db, sql, args) for _, sql, args in jobs]

mine = statements()
if not mine:
    fail('task.sql is empty. Write CREATE INDEX statements.')
for sql in mine:
    if not re.match(r'(\s|--[^\n]*\n|/\*.*?\*/)*CREATE\s+(UNIQUE\s+)?INDEX\b', sql, re.I | re.S):
        fail('Only CREATE INDEX statements belong in task.sql. This one is something else:', shown(sql.splitlines()))
    try:
        db.execute(sql)
    except sqlite3.Error as e:
        fail(f'SQLite refused this statement: {e}', shown(sql.splitlines()))

slow, used = False, set()
indexes = [r[0] for r in db.execute("SELECT name FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL")]
for (name, sql, args), old in zip(jobs, before):
    lines = plan(db, sql, args)
    used |= {i for i in indexes for line in lines if re.search(rf'INDEX {re.escape(i)}(\s|$)', line)}
    scans = any(line.startswith('SCAN') for line in lines)
    slow |= scans
    print(f'{name}: {"still reads everything" if scans else "fine"}. Steps before: {old:,}, now: {steps(db, sql, args):,}. The plan:', shown(lines), sep='\n')
if slow:
    fail('', 'A line with SCAN means: every row is read. Which column does that query look for?')
spare = [i for i in indexes if i not in used]
if spare:
    fail('', f'Both queries are fast. But nothing uses {" and ".join(spare)}.',
         f'With your {len(indexes)} indexes, each new letter is written in {len(indexes) + 1} places. Keep only what a query uses.')
print('', 'The queue is gone. Two small lists, and each new letter is written in three places instead of one. That is the price.', sep='\n')
