# Big steps up, then steps of fifty back down, then single ones.
while is_open():
    wait()
    letter = take()
    size = letter.heaviest
    while trial(letter, size) > letter.days:
        size += letter.heaviest
    while size - 50 > letter.heaviest and trial(letter, size - 50) <= letter.days:
        size -= 50
    while size > letter.heaviest and trial(letter, size - 1) <= letter.days:
        size -= 1
    answer(letter, size)
