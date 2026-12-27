import random

from ledger import ask, compare, connect, one_statement

query = one_statement()
HEADS = ['id', 'name', 'billed', 'paid', 'owes']


def look(customers, parcels, payments):
    db = connect()
    db.executescript('''
        CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE parcel (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id), price INTEGER NOT NULL);
        CREATE TABLE payment (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customer(id), amount INTEGER NOT NULL);''')
    db.executemany('INSERT INTO customer VALUES (?, ?)', customers)
    db.executemany('INSERT INTO parcel (customer_id, price) VALUES (?, ?)', parcels)
    db.executemany('INSERT INTO payment (customer_id, amount) VALUES (?, ?)', payments)
    names, got = ask(db, query)
    want, why = [], ''
    rows = {r[0]: r for r in got if len(r) == 5}
    for i, name in sorted(customers):
        mine, paid = [p for c, p in parcels if c == i], [p for c, p in payments if c == i]
        want.append((i, name, sum(mine), sum(paid), sum(mine) - sum(paid)))
        if not why and mine and len(paid) > 1 and i in rows and rows[i][2] == sum(mine) * len(paid):
            why = f'{name} has {len(mine)} parcels and {len(paid)} payments. Joined, that is {len(mine) * len(paid)} rows, so every parcel is counted {len(paid)} times.'
        elif not why and i in rows and None in rows[i]:
            why = f'{name} has NULL where a 0 belongs.'
        elif not why and i in rows and rows[i][2] == sum(set(mine)) != sum(mine):
            why = f'{name} has two parcels with the same price. They are still two parcels.'
    if len(got) < len(want) and names and len(names) == 5:
        gone = [c for c in want if c[0] not in rows]
        if gone:
            why = f'{gone[0][1]} is missing. Every customer gets a row, also without parcels or payments.'
    compare(names, got, HEADS, want, why)


look([(1, 'Nell'), (2, 'Bram'), (3, 'Pim'), (4, 'Agnes')], [(1, 300), (1, 300), (2, 450), (2, 120)], [(1, 200), (1, 200), (1, 200), (2, 100), (3, 50)])
rnd = random.Random(2)
who = [(i, rnd.choice(['Bram', 'Nell', 'Pim', 'Joss'])) for i in range(1, 80)]
some = lambda: [(rnd.randint(1, 79), rnd.choice([100, 200, 300, 450])) for _ in range(150)]
look(who, some(), some())
print('The bills are right. Rule to keep: join two "many" sides only after each of them is down to one row per customer.')
