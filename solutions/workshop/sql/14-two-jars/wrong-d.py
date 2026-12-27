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
    with db:
        db.execute('BEGIN')
        jars = dict(db.execute('SELECT name, coins FROM jar WHERE name IN (?, ?)', (giver, taker)).fetchall())
        if coins <= 0 or giver not in jars or taker not in jars or jars[giver] < coins:
            raise Refused('not possible')
        db.execute('UPDATE jar SET coins = ? WHERE name = ?', (jars[giver] - coins, giver))
        db.execute('UPDATE jar SET coins = ? WHERE name = ?', (jars[taker] + coins, taker))
        db.execute('INSERT INTO move (giver, taker, coins) VALUES (?, ?, ?)', (giver, taker, coins))
