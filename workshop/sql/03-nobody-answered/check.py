import random

from ledger import ask, compare, connect, fail, one_statement, table

query = one_statement()


def look(letters, answers, small=True):
    db = connect()
    db.executescript('''
        CREATE TABLE letter (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE answer (id INTEGER PRIMARY KEY, letter_id INTEGER REFERENCES letter(id), sent INTEGER NOT NULL);
        CREATE INDEX answer_by_letter ON answer(letter_id);''')
    db.executemany('INSERT INTO letter VALUES (?, ?)', letters)
    db.executemany('INSERT INTO answer (letter_id, sent) VALUES (?, ?)', answers)
    names, got = ask(db, query)
    done = {letter for letter, sent in answers if sent}
    want = [r for r in sorted(letters) if r[0] not in done]
    if small and got != want:
        print('The answers in the ledger:', table(['letter_id', 'sent'], answers), sep='\n')
    why = ''
    if not got and want:
        why = 'Not one row. Somewhere in there a comparison with NULL decides about every letter.'
    elif len(set(got)) < len(got):
        why = 'A letter appears more than once.'
    elif len(names) == 2 and set(got) - set(want):
        i = min(set(got) - set(want))[0]
        why = f'Letter {i} has a sent answer, so it does not belong here.'
        if (i, 0) in answers:
            why += ' It also has a draft. Did the draft let it in?'
    elif len(names) == 2 and set(want) - set(got):
        i = min(set(want) - set(got))[0]
        why = f'Letter {i} is missing. ' + ('It has only a draft.' if (i, 0) in answers else 'It has no answer at all.')
    compare(names, got, ['id', 'name'], want, why)


look([(1, 'Bram'), (2, 'Nell'), (3, 'Pim'), (4, 'Agnes'), (5, 'Joss')], [(1, 1), (None, 1), (3, 0), (4, 0), (4, 1), (4, 0), (None, 0)])
look([(1, 'Bram'), (2, 'Nell')], [])
rnd = random.Random(3)
look([(i, rnd.choice(['Bram', 'Nell', 'Pim'])) for i in range(1, 500)],
     [(rnd.choice([None, *range(1, 500)]), rnd.randint(0, 1)) for _ in range(500)] + [(None, 1)], False)
print('Isolde has her number. This question is called an anti-join. NOT EXISTS says it plainly and does not trip over NULL.')
