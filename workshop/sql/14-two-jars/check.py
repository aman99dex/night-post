import sqlite3

from ledger import connect, fail, load, told

task = load('SCHEMA', 'Refused', 'move')
count = 0


class Cursor(sqlite3.Cursor):
    """The other clerk comes in between a SELECT and the next statement."""
    def execute(self, sql, *args):
        clerk = self.connection
        if clerk.was_read and clerk.visitor:
            visitor, clerk.visitor = clerk.visitor, None
            visitor()
        clerk.was_read = str(sql).lstrip().upper().startswith(('SELECT', 'WITH'))
        return super().execute(sql, *args)


class Clerk(sqlite3.Connection):
    was_read, visitor = False, None

    def cursor(self, factory=Cursor):
        return super().cursor(factory)

    def execute(self, sql, *args):
        return self.cursor().execute(sql, *args)


def office(schema=None, **jars):
    """A new database file with some jars. Returns the player's connection and the one of the other clerk."""
    global count
    count += 1
    file = f'jars-{count}.db'
    db = connect(file, factory=Clerk, timeout=0.5)
    db.execute('PRAGMA journal_mode = WAL')
    try:
        db.executescript(schema or task.SCHEMA)
        db.executemany('INSERT INTO jar (name, coins) VALUES (?, ?)', jars.items())
    except (sqlite3.Error, sqlite3.Warning, TypeError) as e:
        fail(f'SCHEMA does not work: {e}')
    db.commit()
    other = connect(file, isolation_level=None, timeout=0)
    return db, other


def state(other):
    return dict(other.execute('SELECT name, coins FROM jar')), other.execute('SELECT giver, taker, coins FROM move ORDER BY id').fetchall()


def words(state):
    jars, moves = state
    return ', '.join(f'{n} {c}' for n, c in jars.items()) + '. In the book: ' + (', '.join(f'{c} from {g} to {t}' for g, t, c in moves) or 'nothing') + '.'


def try_move(db, *args):
    """None, or the exception."""
    db.was_read = False
    try:
        task.move(db, *args)
    except Exception as e:
        return e
    return None


def is_as(other, db, want, what):
    got, lines = state(other), []
    if got != want:
        lines += [f'It should be: {words(want)}', f'It is:        {words(got)}']
    if db.in_transaction:
        lines += ['A transaction is still open after move() has ended. Until somebody ends it, no other clerk can write, and nobody sees your last changes.']
    if lines:
        fail(what, *lines)


def refused(db, other, what, *args):
    before = state(other)
    e = try_move(db, *args)
    is_as(other, db, before, what)
    if e is None:
        fail(what, 'move() said nothing. It should raise Refused.')
    if not isinstance(e, task.Refused):
        fail(what, f'It should raise Refused. It raised {told(e)}')


def moves():
    db, other = office(tea=100, wood=20)
    what = 'Move 30 coins from tea to wood.'
    e = try_move(db, 'tea', 'wood', 30)
    if e:
        fail(what, f'It stopped with {told(e)}')
    is_as(other, db, ({'tea': 70, 'wood': 50}, [('tea', 'wood', 30)]), what)
    e = try_move(db, 'tea', 'wood', 70)
    if e:
        fail('Move the last 70 coins out of tea.', f'It stopped with {told(e)}')
    for what, trigger in [
        ('The lamp goes out while the second jar is open.', "BEFORE UPDATE ON jar WHEN NEW.coins > OLD.coins BEGIN SELECT RAISE(ABORT, 'the lamp went out'); END"),
        ('The ink runs out while the line in the book is written.', "BEFORE INSERT ON move BEGIN SELECT RAISE(ABORT, 'the ink ran out'); END")]:
        db, other = office(tea=100, wood=20)
        db.execute(f'CREATE TRIGGER trouble {trigger}')
        db.commit()
        e = try_move(db, 'tea', 'wood', 30)
        is_as(other, db, ({'tea': 100, 'wood': 20}, []), what)
        if e is None:
            fail(what, 'move() swallowed the error. The caller thinks the coins have moved.')

    for mine, theirs, what in [(30, 50, 'You move 30 coins out of tea (100 coins). At the same moment another clerk moves 50 out of it.'),
                               (80, 70, 'You move 80 coins out of tea (100 coins). At the same moment another clerk moves 70 out of it. Only one of you can be served.')]:
        db, other = office(tea=100, wood=0, oil=0)
        came = []

        def visitor():
            try:
                other.execute('BEGIN IMMEDIATE')
            except sqlite3.OperationalError:
                return  # the door is locked: the visitor waits until move() has ended
            if other.execute('UPDATE jar SET coins = coins - ? WHERE name = ? AND coins >= ?', (theirs, 'tea', theirs)).rowcount:
                other.execute('UPDATE jar SET coins = coins + ? WHERE name = ?', (theirs, 'oil'))
                other.execute('INSERT INTO move (giver, taker, coins) VALUES (?, ?, ?)', ('tea', 'oil', theirs))
                came.append(True)
            other.execute('COMMIT')
        db.visitor = visitor
        e = try_move(db, 'tea', 'wood', mine)
        first = bool(came)
        if db.in_transaction:
            is_as(other, db, state(other), what)
        if not came:
            visitor()
        possible = mine + theirs <= 100
        if isinstance(e, sqlite3.OperationalError):
            fail(what, f'It stopped with {told(e)}', 'You read first and asked for the right to write later. In between, somebody else wrote, and what you read is old.',
                 'Write without reading first, or begin with BEGIN IMMEDIATE.')
        served = [('tea', 'oil', theirs)] if first else []
        if e is None:
            served.append(('tea', 'wood', mine))
        if came and not first:
            served.append(('tea', 'oil', theirs))
        out = {t: sum(c for _, taker, c in served if taker == t) for t in ('oil', 'wood')}
        want = ({'tea': 100 - out['oil'] - out['wood'], 'wood': out['wood'], 'oil': out['oil']}, served)
        if want[0]['tea'] < 0:
            fail(what, f'Both got their coins. The jar holds {state(other)[0]["tea"]} now.')
        if state(other) != want:
            print('The other clerk came in between your SELECT and your UPDATE. The number you had read was old by then.')
        is_as(other, db, want, what)
        if e is not None and (possible or not isinstance(e, task.Refused)):
            fail(what, f'It should {"work" if possible else "raise Refused"}. It raised {told(e)}')

    db, other = office(tea=0, wood=120)
    refused(db, other, 'Move 200 coins from wood, which holds 120.', 'wood', 'tea', 200)
    refused(db, other, 'Move 5 coins from tea to a jar that does not exist.', 'tea', 'soup', 5)
    refused(db, other, 'Move 5 coins from a jar that does not exist.', 'soup', 'wood', 5)
    refused(db, other, 'Move 0 coins.', 'wood', 'tea', 0)
    refused(db, other, 'Move -40 coins from wood to tea. That would be stealing from tea.', 'wood', 'tea', -40)


def schema():
    good = "INSERT INTO move (giver, taker, coins) VALUES "
    for what, sql in [
        ('a jar with -5 coins', "UPDATE jar SET coins = -5 WHERE name = 'tea'"),
        ('a jar without a number of coins', "INSERT INTO jar (name, coins) VALUES ('oil', NULL)"),
        ('a second jar called tea', "INSERT INTO jar (name, coins) VALUES ('tea', 1)"),
        ('a jar without a name', "INSERT INTO jar (name, coins) VALUES (NULL, 1)"),
        ('a move from a jar that does not exist', good + "('soup', 'wood', 1)"),
        ('a move to a jar that does not exist', good + "('tea', 'soup', 1)"),
        ('a move from nowhere (NULL)', good + "(NULL, 'wood', 1)"),
        ('a move to nowhere (NULL)', good + "('tea', NULL, 1)"),
        ('a move of 0 coins', good + "('tea', 'wood', 0)"),
        ('a move of NULL coins', good + "('tea', 'wood', NULL)"),
        ("'many' coins in a jar. For SQLite a text is bigger than every number, so coins >= 0 lets it in", "UPDATE jar SET coins = 'many' WHERE name = 'tea'"),
        ('half a coin in a jar', "UPDATE jar SET coins = 1.5 WHERE name = 'tea'"),
        ("a move of 'many' coins", good + "('tea', 'wood', 'many')"),
        ('a move of half a coin', good + "('tea', 'wood', 0.5)"),
    ]:
        db, other = office(tea=100, wood=20)
        try:
            other.execute(sql)
        except sqlite3.IntegrityError:
            continue
        except sqlite3.Error as e:
            fail(f'SCHEMA does not work: {e}')
        fail(f'Your tables accept {what}.', f'    {sql}', 'Another program could write this tomorrow. SCHEMA must refuse it.')


moves()
print('move() keeps every coin, also with two clerks and a broken lamp.')
schema()
print('And the tables refuse nonsense by themselves. The function is the lock on the door, the constraints are the wall around it.')
