names = {}      # number -> name. Names never change, so keep them all night

def fetch(numbers):
    found = ask(numbers)
    if found is not None:
        for record in found:
            names[record.number] = record.name
    elif len(numbers) > 1:      # one of these is rotten: look in each half
        half = len(numbers) // 2
        fetch(numbers[:half])
        fetch(numbers[half:])

while is_open():
    wait()
    letters = [take()]
    while waiting():
        letters.append(take())
    numbers = []
    for letter in letters:
        numbers.extend(letter.numbers)
    numbers = list(set(numbers))
    for i in range(0, len(numbers), BAG):
        fetch(numbers[i:i + BAG])
    for letter in letters:
        answer(letter, [names.get(n) for n in letter.numbers])
