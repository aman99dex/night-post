# Whole lines on the slabs, and a contents list with the days of each slab.
def prepare():
    contents = []
    for n in range(PAGES):
        lines = old_page(n)
        carve(f'{n} lines', lines)
        contents.append((n, lines[0][0], lines[-1][0]))
    carve('contents', contents)

def total(question):
    where = COLUMNS.index(question.where)
    over = COLUMNS.index(question.over)
    wanted = COLUMNS.index(question.sum)
    answer = 0
    for n, first, last in lift('contents'):
        if last < question.first_day or first > question.last_day:
            continue
        for line in lift(f'{n} lines'):
            if question.first_day <= line[0] <= question.last_day and line[where] == question.value and line[over] >= question.least:
                answer += line[wanted]
    return answer
