# One slab for each column. Every question lifts four whole columns.
def prepare():
    columns = [[] for _ in COLUMNS]
    for n in range(PAGES):
        for column, values in zip(columns, zip(*old_page(n))):
            column.extend(values)
    for name, values in zip(COLUMNS, columns):
        carve(name, values)

def total(question):
    answer = 0
    for day, value, over, number in zip(lift('day'), lift(question.where), lift(question.over), lift(question.sum)):
        if question.first_day <= day <= question.last_day and value == question.value and over >= question.least:
            answer += number
    return answer
