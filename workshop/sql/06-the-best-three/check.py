import random

from ledger import ask, compare, connect, one_statement

query = one_statement()


def look(couriers):
    db = connect()
    db.execute('CREATE TABLE courier (id INTEGER PRIMARY KEY, name TEXT NOT NULL, road TEXT NOT NULL, letters INTEGER NOT NULL)')
    db.executemany('INSERT INTO courier (name, road, letters) VALUES (?, ?, ?)', couriers)
    names, got = ask(db, query)
    placed = [(road, 1 + sum(r == road and n > letters for _, r, n in couriers), name, letters) for name, road, letters in couriers]
    want = sorted(r for r in placed if r[1] <= 3)
    why = ''
    if len(names) == 4 and got != want:
        right, mine = {(r[0], r[2]): r for r in placed}, {(r[0], r[2]): r for r in got}
        for key, r in mine.items():
            if key in right and r[1] != right[key][1]:
                same = [n for n, road, letters in couriers if road == key[0] and letters == right[key][3]]
                why = f'{key[1]} on {key[0]} is on place {right[key][1]}, not {r[1]}.'
                if len(same) > 1:
                    why += f' {" and ".join(same)} have the same number of letters.'
                else:
                    why += f' {right[key][1] - 1} couriers there have more letters.'
                break
        else:
            gone = [r for r in want if (r[0], r[2]) not in mine]
            if gone:
                why = f'{gone[0][2]} on {gone[0][0]} is missing: place {gone[0][1]} with {gone[0][3]} letters.'
    compare(names, got, ['road', 'place', 'name', 'letters'], want, why)


look([('Bram', 'Mill Road', 90), ('Nell', 'Mill Road', 70), ('Agnes', 'Mill Road', 70), ('Pim', 'Mill Road', 60), ('Ida', 'Mill Road', 10),
      ('Isolde', 'Sea Road', 40), ('Corvin', 'Sea Road', 30), ('Joss', 'Sea Road', 20), ('Tove', 'Sea Road', 20), ('Finn', 'Low Road', 5)])
rnd = random.Random(6)
look([(f'courier {i}', f'road {rnd.randint(1, 30)}', rnd.randint(1, 12)) for i in range(400)])
print('Nobody is left out. On a very big table with few roads, an index on (road, letters) and one small LIMIT query for each road can be faster.')
print('In PostgreSQL that is JOIN LATERAL.')
