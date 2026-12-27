"""Helpers for check.py. The exercise is in task.md, you do not need this file."""
import re
import sqlite3
import sys

LIMIT = 30_000_000  # steps of SQLite's machine before a query counts as endless


def fail(*lines):
    for line in lines:
        print(line)
    sys.exit(1)


def connect(path=':memory:', **options):
    db = sqlite3.connect(path, **options)
    db.execute('PRAGMA foreign_keys = ON')
    # Without this, SQLite takes "Fern Gate" in double quotes for a text. PostgreSQL never does.
    if hasattr(db, 'setconfig'):
        db.setconfig(sqlite3.SQLITE_DBCONFIG_DQS_DML, False)
        db.setconfig(sqlite3.SQLITE_DBCONFIG_DQS_DDL, False)
    return db


def statements(path='task.sql'):
    with open(path, encoding='utf-8-sig', errors='replace') as f:
        text = f.read()
    out, now = [], ''
    for piece in re.split('(;)', text):
        now += piece
        if piece == ';' and sqlite3.complete_statement(now):
            out.append(now)
            now = ''
    out.append(now)
    bare = lambda s: re.sub(r'--[^\n]*|/\*.*?\*/', '', s, flags=re.S).strip(' \t\r\n;')
    return [s.strip() for s in out if bare(s)]


def one_statement(path='task.sql'):
    found = statements(path)
    if not found:
        fail(f'{path} is empty. Write one statement.')
    if len(found) > 1:
        fail(f'{path} holds {len(found)} statements. This job wants exactly one. Is there a ; in the middle?')
    return found[0]


def ask(db, sql, args=(), what=''):
    """The column names and the rows of the player's query. `what` is a line to show if it does not run."""
    used = 0

    def tick():
        nonlocal used
        used += 1000
        return used > LIMIT
    db.set_progress_handler(tick, 1000)
    try:
        cursor = db.execute(sql, args)
        rows = cursor.fetchmany(200_001)
    except (sqlite3.Error, sqlite3.Warning) as e:
        if str(e) == 'interrupted':
            fail(*[what] * bool(what), f'Your query was stopped after {LIMIT:,} steps. It never seems to end.')
        fail(*[what] * bool(what), f'SQLite could not run your query: {e}')
    finally:
        db.set_progress_handler(None, 0)
    if cursor.description is None:
        fail('Your statement returns no rows at all. This job wants a SELECT.')
    if len(rows) > 200_000:
        fail('Your query returned more than 200,000 rows and was stopped. It never seems to end.')
    return [d[0] for d in cursor.description], rows


def table(names, rows, most=14):
    if not rows:
        return '    (no rows)'
    cells = [list(names)] + [['NULL' if v is None else str(v) for v in r] for r in rows[:most]]
    wide = [max(len(r[i]) for r in cells) for i in range(len(names))]
    lines = ['    ' + '  '.join(c.ljust(w) for c, w in zip(r, wide)).rstrip() for r in cells]
    if len(rows) > most:
        lines.append(f'    ... and {len(rows) - most} more')
    return '\n'.join(lines)


def compare(names, got, heads, want, *why):
    """Stop with both tables when the rows are not the same. `why` are extra lines."""
    if got == want:
        return
    if len(names) != len(heads):
        fail(f'Your query returns {len(names)} columns: {", ".join(names)}.', f'It should return {len(heads)}: {", ".join(heads)}.')
    if len(got) <= 14 and len(want) <= 14:
        print('Your query returned:', table(names, got), 'It should return:', table(heads, want), sep='\n')
    else:
        i = next((i for i, (a, b) in enumerate(zip(got, want)) if a != b), min(len(got), len(want)))
        print(f'On a bigger ledger your query returned {len(got)} rows, it should be {len(want)}. First difference, row {i + 1}:',
              'yours:', table(names, got[i:i + 1]), 'right:', table(heads, want[i:i + 1]), sep='\n')
    if sorted(got, key=repr) == sorted(want, key=repr):
        print('The rows are right. The order is not.')
    fail(*[w for w in why if w])


def plan(db, sql, args=()):
    return [row[3] for row in db.execute('EXPLAIN QUERY PLAN ' + sql, args)]


def steps(db, sql, args=()):
    """How many steps SQLite's machine needs. Unlike seconds, this is the same on every computer."""
    used = 0

    def tick():
        nonlocal used
        used += 50
        return 0
    db.set_progress_handler(tick, 50)
    try:
        db.execute(sql, args).fetchall()
    finally:
        db.set_progress_handler(None, 0)
    return max(used, 50)


def shown(lines):
    return '\n'.join('    ' + line for line in lines)


def load(*names):
    """task.py as a module, or a friendly stop."""
    try:
        import task
    except SyntaxError as e:
        fail(f'Python cannot read task.py, line {e.lineno}: {e.msg}')
    except (Exception, SystemExit) as e:
        fail(f'task.py stops while Python loads it. {told(e)}')
    for name in names:
        if not hasattr(task, name):
            fail(f'task.py has no {name} any more. The check needs it.')
    return task


def told(e):
    """One line about an error in the player's code, with the line number."""
    line, tb = '', e.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename.endswith('task.py'):
            line = f' (task.py, line {tb.tb_lineno})'
        tb = tb.tb_next
    return f'{type(e).__name__}: {e}{line}'
