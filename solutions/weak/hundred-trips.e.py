# When a bag is sent back, asks for its numbers one by one.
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
        bag = numbers[i:i + BAG]
        found = ask(bag)
        if found is None:
            found = []
            for n in bag:
                found.extend(ask([n]) or [])
        for record in found:
            names[record.number] = record.name
    for letter in letters:
        answer(letter, [names.get(n) for n in letter.numbers])
