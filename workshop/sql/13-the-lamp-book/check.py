import random
import sqlite3

from ledger import connect, fail, one_statement, table

statement = one_statement()
HEADS = ['name', 'state', 'seen_at', 'changes', 'note']


def look(book, repairs, slips, small=True):
    db = connect(isolation_level=None)
    db.executescript('''
        CREATE TABLE lamp (name TEXT NOT NULL PRIMARY KEY, state TEXT NOT NULL, seen_at TEXT NOT NULL,
                           changes INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '');
        CREATE TABLE repair (id INTEGER PRIMARY KEY, lamp TEXT NOT NULL REFERENCES lamp(name) ON DELETE CASCADE, what TEXT NOT NULL);''')
    db.executemany('INSERT INTO lamp VALUES (?, ?, ?, ?, ?)', book)
    db.executemany('INSERT INTO repair (lamp, what) VALUES (?, ?)', repairs)
    right = {r[0]: r for r in book}
    for name, state, at in slips:
        slip = f'{name} is {state}, seen at {at}'
        before = right.get(name)
        try:
            db.execute(statement, {'name': name, 'state': state, 'seen_at': at})
        except (sqlite3.Error, sqlite3.Warning) as e:
            fail(f'The slip "{slip}" stopped the clerk. SQLite says: {e}', *(['This lamp is already in the book.'] if before else []))
        if not before:
            right[name] = (name, state, at, 0, '')
        elif at > before[2]:
            right[name] = (name, state, at, before[3] + 1, before[4])
        got = db.execute('SELECT name, state, seen_at, changes, note FROM lamp ORDER BY name').fetchall()
        if got != sorted(right.values()):
            mine = [r for r in got if r[0] == name]
            print(f'The slip: {slip}', 'In the book before:', table(HEADS, [before] if before else []),
                  'In the book now:', table(HEADS, mine), 'It should be:', table(HEADS, [right[name]]), sep='\n')
            now = mine[0] if mine else None
            if not now:
                fail('The lamp is not in the book.')
            if now[4] != right[name][4]:
                fail('The note of the keeper is gone. Did the old row survive, or was it thrown away and written again?')
            if before and at <= before[2] and now[:3] != before[:3]:
                fail('This slip is older than what the book knows. Late news must not win.')
            if now[3] != right[name][3]:
                fail('changes counts how often newer news changed the lamp.' + (' The same slip again is not news.' if before and at == before[2] else ''))
            fail('The row is not what it should be, or another lamp was changed too.')
        kept = db.execute('SELECT lamp, what FROM repair ORDER BY id').fetchall()
        if kept != repairs:
            fail(f'The slip: {slip}', f'The lamp looks right, but its repairs are gone: {len(repairs)} before, {len(kept)} now. The old row was deleted on the way, and the repairs went with it.')


day = '2026-12-03 '
look([('gate', 'lit', day + '20:00', 0, ''), ('mill', 'lit', day + '20:10', 2, 'sticks when it rains')], [('gate', 'new glass'), ('mill', 'new wick')],
     [('tower', 'lit', day + '20:15'), ('gate', 'dark', day + '21:40'), ('gate', 'lit', day + '21:05'), ('gate', 'dark', day + '21:40'), ('gate', 'lit', day + '22:10'), ('mill', 'dark', day + '21:00')])
rnd = random.Random(13)
look([], [], [(f'lamp {rnd.randint(1, 12)}', rnd.choice(['lit', 'dark']), day + f'{rnd.randint(18, 23)}:{rnd.randint(0, 59):02}') for _ in range(300)])
print('The slips can come in any order and as often as they like, and the book ends up the same. That is an upsert, and it is idempotent.')
