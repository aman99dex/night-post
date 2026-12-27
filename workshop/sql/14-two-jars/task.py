import sqlite3

SCHEMA = '''
CREATE TABLE jar (
    name TEXT,
    coins INTEGER
);
CREATE TABLE move (
    id INTEGER PRIMARY KEY,
    giver TEXT,
    taker TEXT,
    coins INTEGER
);
'''


class Refused(Exception):
    """This move is not possible, and nothing was changed."""


def move(db: sqlite3.Connection, giver: str, taker: str, coins: int) -> None:
    (has,) = db.execute('SELECT coins FROM jar WHERE name = ?', (giver,)).fetchone()
    if has < coins:
        raise Refused(f'{giver} has only {has} coins')
    db.execute('UPDATE jar SET coins = ? WHERE name = ?', (has - coins, giver))
    db.commit()
    db.execute('UPDATE jar SET coins = coins + ? WHERE name = ?', (coins, taker))
    db.commit()
    db.execute('INSERT INTO move (giver, taker, coins) VALUES (?, ?, ?)', (giver, taker, coins))
    db.commit()
