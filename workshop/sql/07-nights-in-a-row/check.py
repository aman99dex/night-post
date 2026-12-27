import random
from datetime import date, timedelta

from ledger import ask, compare, connect, one_statement

query = one_statement()


def look(lines):
    db = connect()
    db.execute('CREATE TABLE burning (lamp TEXT NOT NULL, night TEXT NOT NULL)')
    db.executemany('INSERT INTO burning VALUES (?, ?)', [(lamp, night.isoformat()) for lamp, night in lines])
    names, got = ask(db, query)
    want = []
    for lamp, night in sorted(set(lines)):
        if want and want[-1][0] == lamp and want[-1][2] == night - timedelta(1):
            want[-1][2] = night
            want[-1][3] += 1
        else:
            want.append([lamp, night, night, 1])
    want = [(lamp, a.isoformat(), b.isoformat(), n) for lamp, a, b, n in want]
    why = ''
    if len(names) == 4 and got != want:
        mine = {(r[0], r[1]): r for r in got}
        for lamp, first, last, nights in want:
            r = mine.get((lamp, first))
            twice = [n.isoformat() for l, n in lines if l == lamp and first <= n.isoformat() <= last and lines.count((l, n)) > 1]
            if r and r[2] > last:
                why = f'{lamp}: your stretch from {first} goes on to {r[2]}, but the lamp was dark on the night after {last}.'
            elif r and r[2] == last and r[3] != nights and twice:
                why = f'{lamp}: the night {twice[0]} is in the book twice. It is still one night.'
            elif not r or r[2] < last:
                why = f'{lamp}: {first} to {last} is one unbroken stretch. Yours breaks inside it.'
                if all(r[3] == 1 for r in got):
                    why += " Do you subtract from the text? '2026-12-03' - 1 is 2025: SQLite reads the text only up to the first sign that is not a digit."
                elif twice:
                    why += f' The night {twice[0]} is in the book twice.'
                elif first[5:7] != last[5:7]:
                    why += ' It breaks where a new month begins.'
            if why:
                break
    compare(names, got, ['lamp', 'first_night', 'last_night', 'nights'], want, why)


n = lambda month, day: date(2026, month, day)
look([('gate', n(12, 5)), ('gate', n(12, 3)), ('gate', n(12, 4)), ('gate', n(12, 9)), ('gate', n(12, 10)),
      ('mill', n(11, 29)), ('mill', n(11, 30)), ('mill', n(12, 1)), ('mill', n(12, 4)),
      ('tower', n(12, 1)), ('tower', n(12, 2)), ('tower', n(12, 2)), ('tower', n(12, 3))])
rnd = random.Random(7)
nights = [date(2026, 12, 20) + timedelta(i) for i in range(80)]
lines = [(f'lamp {i}', night) for i in range(6) for night in nights if rnd.random() < 0.7 for _ in range(rnd.choice([1, 1, 1, 2]))]
rnd.shuffle(lines)
look(lines)
print('Nell can see every dark night now. DENSE_RANK instead of ROW_NUMBER would also have forgiven the double lines, with COUNT(DISTINCT night).')
