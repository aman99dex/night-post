# Column by column, page by page, but it asks every slab of days if it is needed.
def prepare():
    for n in range(PAGES):
        for name, values in zip(COLUMNS, zip(*old_page(n))):
            carve(f'{n} {name}', values)

def total(question):
    answer = 0
    for n in range(PAGES):
        days = lift(f'{n} day')
        if days[-1] < question.first_day or days[0] > question.last_day:
            continue
        for day, value, over, number in zip(days, lift(f'{n} {question.where}'), lift(f'{n} {question.over}'), lift(f'{n} {question.sum}')):
            if question.first_day <= day <= question.last_day and value == question.value and over >= question.least:
                answer += number
    return answer
