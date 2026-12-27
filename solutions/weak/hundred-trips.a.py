# One trip for each letter, and halves when the bag is sent back. Good, until the letters are small and many.
names = {}
def fetch(numbers):
    found = ask(numbers)
    if found is not None:
        for record in found:
            names[record.number] = record.name
    elif len(numbers) > 1:
        half = len(numbers) // 2
        fetch(numbers[:half])
        fetch(numbers[half:])
while is_open():
    wait()
    letter = take()
    for i in range(0, len(letter.numbers), BAG):
        fetch(letter.numbers[i:i + BAG])
    answer(letter, [names.get(n) for n in letter.numbers])
