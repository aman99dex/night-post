import random
import re
import sqlite3

from ledger import connect, fail, load, plan, shown, table, told

task = load('expand', 'backfill', 'contract')
TOWNS = ['Fern Gate', 'Mill End', 'Long Acre', 'Stone Ford', 'Upper Mill']
STREETS = ['Mill Lane 4', 'Room 2, Old Bakery, Hill Street 9', 'Behind the well', 'Sea Road 11']
count = 0


def split(address):
    town, _, street = address.partition(', ')
    return town, street


class Office:
    def __init__(self, letters):
        global count
        count += 1
        self.file, self.rnd, self.last = f'office-{count}.db', random.Random(15 + count), 0
        self.db = connect(self.file, timeout=1)
        self.db.execute('PRAGMA journal_mode = WAL')
        self.db.executescript('''
            CREATE TABLE letter (id INTEGER PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL);
            CREATE TABLE stamp (id INTEGER PRIMARY KEY, letter_id INTEGER NOT NULL REFERENCES letter(id) ON DELETE CASCADE, pennies INTEGER NOT NULL);''')
        self.letters = {}
        for i in range(1, letters + 1):
            self.letters[i * 3] = (f'name {i}', self.address())
        self.db.executemany('INSERT INTO letter VALUES (?, ?, ?)', [(i, *r) for i, r in self.letters.items()])
        self.stamps = {i: (letter, 5) for i, letter in enumerate(self.letters, 1)}
        self.db.executemany('INSERT INTO stamp VALUES (?, ?, ?)', [(i, *r) for i, r in self.stamps.items()])
        self.db.commit()
        self.old = connect(self.file, isolation_level=None, timeout=0.2)  # the clerk with the old program

    def address(self):
        town = self.rnd.choice(TOWNS)
        return town if self.rnd.random() < 0.1 else f'{town}, {self.rnd.choice(STREETS)}'

    def old_program(self, when):
        """Two new letters, two new addresses, one new name, one letter thrown away. Then read everything."""
        doing = ''
        try:
            for address in [self.address(), f'New Town {self.rnd.randint(1, 9)}, First House']:
                doing = f"INSERT INTO letter (name, address) VALUES ('late letter', '{address}')"
                i = self.old.execute('INSERT INTO letter (name, address) VALUES (?, ?)', ('late letter', address)).lastrowid
                self.letters[i] = ('late letter', address)
            ids = sorted(self.letters)
            for i in [self.rnd.choice(ids[:40]), self.rnd.choice(ids)]:
                address = self.rnd.choice([self.address(), 'Moved Away, Barn'])
                doing = f"UPDATE letter SET address = '{address}' WHERE id = {i}"
                self.old.execute('UPDATE letter SET address = ? WHERE id = ?', (address, i))
                self.letters[i] = (self.letters[i][0], address)
            i = self.rnd.choice(ids)
            doing = f"UPDATE letter SET name = 'new name' WHERE id = {i}"
            self.old.execute('UPDATE letter SET name = ? WHERE id = ?', ('new name', i))
            self.letters[i] = ('new name', self.letters[i][1])
            i = self.rnd.choice(ids)
            doing = f'DELETE FROM letter WHERE id = {i}'
            self.old.execute('DELETE FROM letter WHERE id = ?', (i,))
            del self.letters[i]
            self.stamps = {s: r for s, r in self.stamps.items() if r[0] != i}
            doing = 'SELECT id, name, address FROM letter'
            got = {i: (n, a) for i, n, a in self.old.execute(doing)}
        except sqlite3.Error as e:
            fail(f'{when}, a clerk with the old program ran:', f'    {doing}', f'and got: {e}',
                 *(['A transaction of yours is still open somewhere.'] if 'locked' in str(e) else []))
        if got != self.letters:
            fail(f'{when}, the old program does not see its own letters any more.')

    def run(self, what, function, *args):
        try:
            back = function(self.db, *args)
        except Exception as e:
            fail(f'{what} stopped with {told(e)}')
        if self.db.in_transaction:
            fail(f'{what} leaves a transaction open. Commit before you return.')
        return back


def rows(db, sql, *args):
    try:
        return db.execute(sql, args).fetchall()
    except sqlite3.Error as e:
        fail(f'The check could not run: {sql}', f'SQLite says: {e}')


# ---- expand ----
o = Office(500)
changed = o.db.total_changes
o.run('expand()', task.expand)
changed = o.db.total_changes - changed
o.old_program('After expand()')
ready = 'SELECT COUNT(*) FROM letter WHERE town_id IS NOT NULL'
for name, want in [('letter', ['address', 'id', 'name', 'street', 'town_id']), ('town', ['id', 'name'])]:
    got = sorted(r[1] for r in rows(o.db, f'PRAGMA table_info({name})'))
    if not set(want) <= set(got):
        fail(f'After expand(), {name} should have the columns {", ".join(want)}. It has: {", ".join(got) or "none"}.')
done = rows(o.old, ready)[0][0]
if done > 10:
    fail(f'expand() filled in {done} old letters. With millions of letters, every clerk waits while that runs. Leave them to backfill().')
if changed > 100:
    fail(f'expand() wrote {changed} rows, and there are only 500 old letters. With millions of letters, every clerk waits while that runs. Leave the old letters to backfill().')
print('expand() is fine: the old program did not notice.')

# ---- backfill ----
for turn in range(1, 200):
    if turn % 3 == 0:  # as after a restart
        o.db.close()
        o.db = connect(o.file, timeout=1)
    before = rows(o.old, ready)[0][0]
    n = o.run('backfill()', task.backfill, 40)
    now = rows(o.old, ready)[0][0]
    if type(n) is not int:
        fail(f'backfill() returned {n!r}. It should return how many letters it did.')
    if now - before > 40:
        fail(f'backfill(db, 40) did {now - before} letters in one go. The limit is there so that nobody waits long.')
    if n == 0:
        break
    if n < 0 or n > 40:
        fail(f'backfill(db, 40) returned {n}.')
    if turn < 25:  # then it is evening, and a backfill() that looks for changed addresses can catch up
        o.old_program(f'After backfill() number {turn}')
else:
    fail('backfill() never returns 0, and it was called 199 times for 500 letters.')
left = rows(o.old, 'SELECT id, address FROM letter WHERE town_id IS NULL')
if left:
    fail(f'backfill() says there is nothing left, but {len(left)} letters have no town. The first one:', table(['id', 'address'], left[:1]))
print(f'backfill() is fine: {turn - 1} small steps, and the clerks wrote in between.')

# ---- contract ----
o.old_program('Just before contract()')


def wrong_rows(sql):
    got = {i: r for i, *r in rows(o.old, sql)}
    return [(i, a, *got.get(i, ('(no letter)', ''))) for i, (_, a) in sorted(o.letters.items()) if tuple(got.get(i, ())) != split(a)]


both = 'SELECT l.id, t.name, l.street FROM letter l LEFT JOIN town t ON t.id = l.town_id'
try:
    task.contract(o.db)
except Exception as e:
    # Fair: a letter was not ready. Then backfill() must be able to finish the work.
    if o.db.in_transaction:
        fail(f'contract() raised {told(e)}', 'That may be right, but a transaction is still open.')
    for _ in range(50):
        if not o.run('backfill()', task.backfill, 40):
            break
    o.run('contract()', task.contract)
if o.db.in_transaction:
    fail('contract() leaves a transaction open. Commit before you return.')
columns = sorted(r[1] for r in rows(o.old, 'PRAGMA table_info(letter)'))
if columns != ['id', 'name', 'street', 'town_id']:
    fail(f'After contract(), letter should have exactly the columns id, name, town_id, street. It has: {", ".join(columns)}.')
bad = wrong_rows(both)
if bad:
    print(f'After contract(), {len(bad)} letters have a wrong town or street. The first ones:',
          table(['id', 'address was', 'town now', 'street now'], bad[:5]), sep='\n')
    fail('These letters got their address from the old program while you worked. Was that before or after backfill() came by? Who tells the new columns?')
if len(rows(o.old, 'SELECT id FROM letter')) != len(o.letters):
    fail('There are letters in the new table that the old program had thrown away.')
if {i: n for i, n in rows(o.old, 'SELECT id, name FROM letter')} != {i: n for i, (n, _) in o.letters.items()}:
    fail('Some letters have lost their right name on the way.')
stamps = {i: (a, b) for i, a, b in rows(o.old, 'SELECT id, letter_id, pennies FROM stamp')}
if stamps != o.stamps:
    fail(f'There were {len(o.stamps)} stamps, and {len(stamps)} are left. When a table is dropped with foreign keys on, SQLite first deletes its rows, and ON DELETE CASCADE does its work.')
if rows(o.db, 'PRAGMA foreign_keys') != [(1,)]:
    fail('Your connection has foreign keys switched off now. The next one who uses it has no safety net.')
if rows(o.old, 'PRAGMA foreign_key_check'):
    fail('Some rows refer to a letter or a town that does not exist (PRAGMA foreign_key_check).')

town = rows(o.old, 'SELECT id, name FROM town LIMIT 1')[0]
for what, sql in [
    ('a letter without a town', "INSERT INTO letter (name, town_id, street) VALUES ('x', NULL, 'y')"),
    ('a letter to a town that does not exist', "INSERT INTO letter (name, town_id, street) VALUES ('x', 999999, 'y')"),
    ('a letter without a name', f"INSERT INTO letter (name, town_id, street) VALUES (NULL, {town[0]}, 'y')"),
    ('a letter with NULL as its street', f"INSERT INTO letter (name, town_id, street) VALUES ('x', {town[0]}, NULL)"),
    ('the same town twice', f"INSERT INTO town (name) VALUES ('{town[1]}')"),
    ('a stamp on a letter that does not exist', 'INSERT INTO stamp (letter_id, pennies) VALUES (999999, 1)'),
]:
    try:
        o.old.execute(sql)
    except sqlite3.IntegrityError:
        continue
    except sqlite3.Error as e:
        fail(f'After contract(), this did not work: {sql}', f'SQLite says: {e}', *(['Is a trigger from expand() still there?'] if 'address' in str(e) else []))
    fail(f'After contract(), the tables accept {what}.')
try:
    i = o.old.execute('INSERT INTO letter (name, town_id, street) VALUES (?, ?, ?)', ('new program', town[0], 'Sea Road 1')).lastrowid
    o.old.execute('INSERT INTO stamp (letter_id, pennies) VALUES (?, 5)', (i,))
    o.old.execute('DELETE FROM letter WHERE id = ?', (i,))
except sqlite3.Error as e:
    fail(f'After contract(), the new program cannot write a letter. SQLite says: {e}', *(['Is a trigger from expand() still there?'] if 'address' in str(e) else []))
if rows(o.old, 'SELECT 1 FROM stamp WHERE letter_id = ?', i):
    fail('When a letter is deleted, its stamps should go too, as before.')
lines = plan(o.old, 'SELECT id FROM letter WHERE town_id = ?', (1,))
if not lines[0].startswith('SEARCH'):
    fail('Isolde asks for the letters of one town, and the plan says:', shown(lines), 'The index on town_id is missing.')
print('contract() is fine: every letter, every stamp, and strict tables.')

# ---- contract too early ----
o = Office(30)
o.run('expand()', task.expand)
try:
    task.contract(o.db)
except Exception:
    pass
else:
    fail('contract() was called while 30 letters had no town yet, and it raised nothing.')
if o.db.in_transaction:
    fail('contract() was called too early and raised an error. That is right, but it leaves a transaction open.')
if rows(o.db, 'PRAGMA foreign_keys') != [(1,)]:
    fail('contract() was called too early and raised an error. That is right, but foreign keys stay switched off on your connection.')
o.old_program('After a contract() that came too early')
if {i: (a, b) for i, a, b in rows(o.old, 'SELECT id, letter_id, pennies FROM stamp')} != o.stamps:
    fail('contract() was called too early. It raised an error, but stamps are missing now.')
print('And called too early, contract() refuses and leaves everything as it was.')
print('Nobody at the window noticed anything. Isolde did. She asked how many letters go to Fern Gate, and for once she smiled at the number.')
