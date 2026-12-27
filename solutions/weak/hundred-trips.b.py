# Never sends the courier out with a half empty bag.
names = {}
letters = []
numbers = []
def fetch(numbers):
    found = ask(numbers)
    if found is not None:
        for record in found:
            names[record.number] = record.name
    elif len(numbers) > 1:
        half = len(numbers) // 2
        fetch(numbers[:half])
        fetch(numbers[half:])
def go():
    global letters, numbers
    for i in range(0, len(numbers), BAG):
        fetch(numbers[i:i + BAG])
    for letter in letters:
        answer(letter, [names.get(n) for n in letter.numbers])
    letters = []
    numbers = []
while is_open():
    wait()
    if waiting() == 0:
        go()
        break
    letter = take()
    letters.append(letter)
    numbers.extend(letter.numbers)
    if len(numbers) >= BAG:
        go()
