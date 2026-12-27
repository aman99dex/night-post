from itertools import groupby

BLOCK = 4   # old pages in one block

def runs(values):
    # ['a', 'a', 'b'] becomes [('a', 2), ('b', 1)]
    return [(value, len(list(same))) for value, same in groupby(values)]

def prepare():
    contents = []
    for block in range(0, PAGES, BLOCK):
        lines = []
        for n in range(block, min(PAGES, block + BLOCK)):
            lines += old_page(n)
        for name, values in zip(COLUMNS, zip(*lines)):
            short = name in ('day', 'village', 'kind', 'clerk')
            carve(f'{block} {name}', runs(values) if short else values)
        contents.append((block, lines[0][0], lines[-1][0]))
    carve('contents', contents)

def spans(pairs, wanted):
    # the lines (from, to) of the runs whose value is wanted
    found, line = [], 0
    for value, count in pairs:
        if wanted(value):
            found.append((line, line + count))
        line += count
    return found

def total(question):
    first, last = question.first_day, question.last_day
    answer = 0
    for block, low, high in lift('contents'):
        if high < first or low > last:
            continue
        matches = spans(lift(f'{block} {question.where}'), lambda value: value == question.value)
        if matches and (low < first or high > last):
            days = spans(lift(f'{block} day'), lambda day: first <= day <= last)
            a, b = days[0][0], days[-1][1]
            matches = [(max(a, x), min(b, y)) for x, y in matches if x < b and y > a]
        if not matches:
            continue
        over = lift(f'{block} {question.over}')
        numbers = lift(f'{block} {question.sum}')
        for x, y in matches:
            for i in range(x, y):
                if over[i] >= question.least:
                    answer += numbers[i]
    return answer
