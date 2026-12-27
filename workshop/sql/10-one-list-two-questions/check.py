import random
import re
import sqlite3

from ledger import connect, fail, one_statement, plan, shown, statements, steps

create = one_statement()
if not re.match(r'(\s|--[^\n]*\n|/\*.*?\*/)*CREATE\s+(UNIQUE\s+)?INDEX\b', create, re.I | re.S):
    fail('task.sql should hold one CREATE INDEX statement and nothing else.')
db = connect()
db.execute('CREATE TABLE letter (id INTEGER PRIMARY KEY, town TEXT NOT NULL, day TEXT NOT NULL, weight INTEGER NOT NULL, sender TEXT NOT NULL)')
rnd = random.Random(10)
db.executemany('INSERT INTO letter (town, day, weight, sender) VALUES (?, ?, ?, ?)',
               [(f'town {rnd.randint(1, 50)}', f'2026-{rnd.randint(1, 12):02}-{rnd.randint(1, 28):02}', rnd.randint(5, 900), f'sender {i}') for i in range(20_000)])
db.commit()
by_day, count = statements('queries.sql')
a, b = {'town': 'town 7', 'from': '2026-11-01', 'until': '2026-12-01'}, {'town': 'town 7'}
before = steps(db, by_day, a), steps(db, count, b)
try:
    db.execute(create)
except sqlite3.Error as e:
    fail(f'SQLite refused your index: {e}')

one, two = plan(db, by_day, a), plan(db, count, b)
print(f'1. weight per day. Steps without an index: {before[0]:,}, now: {steps(db, by_day, a):,}. The plan:', shown(one), sep='\n')
print(f'2. letters of a town. Steps without an index: {before[1]:,}, now: {steps(db, count, b):,}. The plan:', shown(two), sep='\n')
print()
text = '\n'.join(one)
if not text.startswith('SEARCH'):
    fail('Query 1 still reads everything.')
if 'town=?' not in text:
    fail('Query 1 finds the days, and then walks past the letters of all 50 towns on those days. The town is not used for searching.')
if not re.search(r'town=\? AND day[<>]', text):
    fail('Query 1 finds the town, and then reads all its letters of the whole year. The range on day is not used for searching.')
if 'TEMP B-TREE' in text:
    fail('Query 1 has to sort its rows (TEMP B-TREE), although the index could deliver them in order.')
if 'COVERING INDEX' not in text:
    fail('Query 1 finds the right lines, and then opens the table once for each of them. Which column does it fetch there?')
if not two[0].startswith('SEARCH'):
    fail('Query 2 still reads everything. An index only helps if the query knows its first column.')
print('One list, two questions. The rule to say aloud: first the columns with =, then the range or the sort order, then what is only read.')
