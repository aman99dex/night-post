# Little first, then the Reader, again and again until it wakes up.
while is_open():
    wait()
    letter = take()
    answer = ask('little', letter)
    if not check(letter, answer):
        answer = None
        while not answer:
            answer = ask('reader', letter)
    send(letter, answer)
