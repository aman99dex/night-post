import sqlite3

SCHEMA = '''
CREATE TABLE jar (
    name TEXT NOT NULL PRIMARY KEY,
    coins INTEGER NOT NULL CHECK (coins >= 0)
) STRICT;
CREATE TABLE move (
    id INTEGER PRIMARY KEY,
    giver TEXT NOT NULL REFERENCES jar(name),
    taker TEXT NOT NULL REFERENCES jar(name),
    coins INTEGER NOT NULL CHECK (coins > 0)
) STRICT;
'''


class Refused(Exception):
    """This move is not possible, and nothing was changed."""


def move(db: sqlite3.Connection, giver: str, taker: str, coins: int) -> None:
    if coins <= 0:
        raise Refused(f'{coins} coins cannot be moved')
    try:
        with db:
            took = db.execute('UPDATE jar SET coins = coins - ? WHERE name = ? AND coins >= ?', (coins, giver, coins))
            if took.rowcount != 1:
                raise Refused(f'{giver} does not hold {coins} coins')
            gave = db.execute('UPDATE jar SET coins = coins + ? WHERE name = ?', (coins, taker))
            if gave.rowcount != 1:
                raise Refused(f'there is no jar called {taker}')
            db.execute('INSERT INTO move (giver, taker, coins) VALUES (?, ?, ?)', (giver, taker, coins))
    except sqlite3.IntegrityError as e:
        raise Refused(str(e)) from e
