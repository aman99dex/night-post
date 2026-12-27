import random

from ledger import ask, compare, connect, fail, one_statement, table

query = one_statement()


def look(rows, small):
    db = connect()
    db.execute('CREATE TABLE letter (id INTEGER PRIMARY KEY, name TEXT NOT NULL, town TEXT, weight INTEGER)')
    db.executemany('INSERT INTO letter VALUES (?, ?, ?, ?)', rows)
    names, got = ask(db, query)
    want = [(i, n) for i, n, town, weight in sorted(rows) if town != 'Fern Gate' and (weight is None or weight <= 500)]
    if small and got != want and len(names) == 2:
        left = [r for r in sorted(rows) if r[:2] in want and r[:2] not in got]
        extra = [r for r in sorted(rows) if r[:2] in got and r[:2] not in want]
        heads = ['id', 'name', 'town', 'weight']
        if left:
            print('Left behind, but these should go on the cart:', table(heads, left), sep='\n')
        if extra:
            print('On the cart, but these should stay:', table(heads, extra), sep='\n')
        if left or extra:
            fail()
    compare(names, got, ['id', 'name'], want)


look([(1, 'Bram', 'Lower Mill', 120), (2, 'Nell', 'Fern Gate', 80), (3, 'Pim', None, 200), (4, 'Agnes', 'Long Acre', 900),
      (5, 'Joss', 'Stone Ford', None), (6, 'Corvin', 'Fern Gate', None), (7, 'Isolde', None, 900), (8, 'Nell', None, None),
      (9, 'Bram', 'Stone Ford', 500), (10, 'Pim', 'Fern Gate', 700)], True)
rnd = random.Random(1)
look([(i, rnd.choice(['Bram', 'Nell', 'Pim']), rnd.choice(['Fern Gate', 'Lower Mill', 'Stone Ford', None]), rnd.choice([None, 80, 499, 500, 501, 900]))
      for i in rnd.sample(range(1, 2000), 400)], False)
print("The cart is full and the floor is empty. PostgreSQL also has a short form for the first half: town IS DISTINCT FROM 'Fern Gate'.")
