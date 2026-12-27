# Keeps its own lists in memory, by value and by month. Fast, until lightning wipes them.
MONTH = 43800
mine = {}   # column -> {(value, month): [entries]}
upto = {}
used = {}
q = 0
def catch(column):
    m = mine.setdefault(column, {})
    i = upto.get(column, 0)
    e = read(LEDGER, i)
    while e:
        k = (getattr(e, column), e.minute // MONTH)
        if k in m:
            m[k].append(e)
        else:
            m[k] = [e]
        i += 1
        e = read(LEDGER, i)
    upto[column] = i
while is_open():
    wait()
    letter = take()
    if letter.kind == 'entry':
        write(letter)
        continue
    catch(letter.by)
    m = mine[letter.by]
    total = 0
    for month in range(letter.first // MONTH, letter.last // MONTH + 1):
        for e in m.get((letter.value, month), []):
            if letter.first <= e.minute <= letter.last:
                total += e.coins
    answer(letter, total)
