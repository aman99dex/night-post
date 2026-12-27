# Once the Reader has slept, never trust it again.
asleep = False
while is_open():
    wait()
    letter = take()
    answer = ask('little', letter)
    if not check(letter, answer):
        answer = None
        if not asleep:
            answer = ask('reader', letter)
        if not answer:
            asleep = True
            answer = ask('far', letter)
    send(letter, answer)
