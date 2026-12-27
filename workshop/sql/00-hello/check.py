import sqlite3
import sys

db = sqlite3.connect(':memory:')
db.execute('CREATE TABLE letter (id INTEGER, name TEXT, town TEXT)')
db.executemany('INSERT INTO letter VALUES (?, ?, ?)', [
    (4, 'Joss', None), (1, 'Bram', 'Lower Mill'), (3, 'Nell', 'Fern Gate'), (2, 'Pim', None), (5, 'Agnes', 'Fern Gate')])
want = [(2, 'Pim'), (4, 'Joss')]

with open('task.sql', encoding='utf-8-sig') as f:
    query = f.read()
try:
    got = db.execute(query).fetchall()
except (sqlite3.Error, sqlite3.Warning) as e:
    print('SQLite could not run your query:', e)
    sys.exit(1)

if got != want:
    print('Your query returned:', got or 'no rows')
    print('It should return:   ', want)
    sys.exit(1)
