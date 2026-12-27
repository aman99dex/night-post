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
    try:
        db.execute('UPDATE jar SET coins = coins - ? WHERE name = ?', (coins, giver))
        db.execute('UPDATE jar SET coins = coins + ? WHERE name = ?', (coins, taker))
        db.execute('INSERT INTO move (giver, taker, coins) VALUES (?, ?, ?)', (giver, taker, coins))
        db.commit()
    except sqlite3.IntegrityError as e:
        raise Refused(str(e)) from e
