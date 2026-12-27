# Trusts the records to come back in the order of the question.
def fetch(numbers):
    found = ask(numbers)
    if found is not None:
        return found
    if len(numbers) == 1:
        return []
    half = len(numbers) // 2
    return fetch(numbers[:half]) + fetch(numbers[half:])
while is_open():
    wait()
    letters = [take()]
    while waiting():
        letters.append(take())
    numbers = []
    for letter in letters:
        numbers.extend(letter.numbers)
    records = []
    for i in range(0, len(numbers), BAG):
        records.extend(fetch(numbers[i:i + BAG]))
    k = 0
    for letter in letters:
        names = []
        for n in letter.numbers:
            names.append(records[k].name if k < len(records) else None)
            k += 1
        answer(letter, names)
