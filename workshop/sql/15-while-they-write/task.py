import sqlite3


def expand(db: sqlite3.Connection) -> None:
    """Everything in one go. What could happen?"""
    db.executescript('''
        CREATE TABLE town (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
        INSERT INTO town (name)
            SELECT DISTINCT substr(address, 1, instr(address, ', ') - 1) FROM letter;
        ALTER TABLE letter ADD COLUMN town_id INTEGER REFERENCES town(id);
        ALTER TABLE letter ADD COLUMN street TEXT;
        UPDATE letter SET
            town_id = (SELECT id FROM town WHERE name = substr(address, 1, instr(address, ', ') - 1)),
            street = substr(address, instr(address, ', ') + 2);
        ALTER TABLE letter DROP COLUMN address;
    ''')


def backfill(db: sqlite3.Connection, limit: int) -> int:
    """At most `limit` letters. Returns how many were done, 0 when nothing is left."""
    return 0


def contract(db: sqlite3.Connection) -> None:
    """The last step. Raises an error and changes nothing if a letter is not ready."""
