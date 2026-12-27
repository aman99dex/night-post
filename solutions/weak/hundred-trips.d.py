# When a bag is sent back, gives up on every number in it.
while is_open():
    wait()
    letters = [take()]
    while waiting():
        letters.append(take())
    numbers = []
    for letter in letters:
        numbers.extend(letter.numbers)
    names = {}
    for i in range(0, len(numbers), BAG):
        for record in ask(numbers[i:i + BAG]) or []:
            names[record.number] = record.name
    for letter in letters:
        answer(letter, [names.get(n) for n in letter.numbers])
