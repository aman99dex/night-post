import sqlite3

# There is always a comma in address || ', ', also when the address is only a town.
TOWN = "substr({0}, 1, instr({0} || ', ', ', ') - 1)"
STREET = "substr({0}, instr({0} || ', ', ', ') + 2)"


def expand(db: sqlite3.Connection) -> None:
    town, street = TOWN.format('NEW.address'), STREET.format('NEW.address')
    follow = f'''BEGIN
            INSERT INTO town (name) VALUES ({town}) ON CONFLICT DO NOTHING;
            UPDATE letter SET town_id = (SELECT id FROM town WHERE name = {town}), street = {street} WHERE id = NEW.id;
        END'''
    with db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('CREATE TABLE town (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)')
        db.execute('ALTER TABLE letter ADD COLUMN town_id INTEGER REFERENCES town(id)')
        db.execute('ALTER TABLE letter ADD COLUMN street TEXT')
        db.execute(f"UPDATE letter SET street = {STREET.format('address')}")
        db.execute('CREATE INDEX letter_by_town ON letter(town_id)')
        db.execute(f'CREATE TRIGGER letter_written AFTER INSERT ON letter {follow}')
        db.execute(f'CREATE TRIGGER letter_moved AFTER UPDATE OF address ON letter {follow}')


def backfill(db: sqlite3.Connection, limit: int) -> int:
    with db:
        db.execute('BEGIN IMMEDIATE')
        ids = db.execute('SELECT id FROM letter WHERE town_id IS NULL LIMIT ?', (limit,)).fetchall()
        town, street = TOWN.format('address'), STREET.format('address')
        db.executemany(f'INSERT INTO town (name) SELECT {town} FROM letter WHERE id = ? ON CONFLICT DO NOTHING', ids)
        db.executemany(f'UPDATE letter SET town_id = (SELECT id FROM town WHERE name = {town}), street = {street} WHERE id = ?', ids)
    return len(ids)


def contract(db: sqlite3.Connection) -> None:
    db.execute('PRAGMA foreign_keys = OFF')
    try:
        with db:
            db.execute('BEGIN IMMEDIATE')
            (left,) = db.execute('SELECT COUNT(*) FROM letter WHERE town_id IS NULL').fetchone()
            if left:
                raise RuntimeError(f'{left} letters are not ready')
            db.execute('''CREATE TABLE letter_new (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                town_id INTEGER NOT NULL REFERENCES town(id),
                street TEXT NOT NULL)''')
            db.execute('INSERT INTO letter_new (id, name, town_id, street) SELECT id, name, town_id, street FROM letter')
            db.execute('DROP TABLE letter')
            db.execute('ALTER TABLE letter_new RENAME TO letter')
            db.execute('CREATE INDEX letter_by_town ON letter(town_id)')
            if db.execute('PRAGMA foreign_key_check').fetchall():
                raise RuntimeError('some rows refer to nothing')
    finally:
        db.execute('PRAGMA foreign_keys = ON')
