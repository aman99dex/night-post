# Little first, then the Reader. If the Reader sleeps, the far mind. It knocks every time.
while is_open():
    wait()
    letter = take()
    answer = ask('little', letter)
    if not check(letter, answer):
        answer = ask('reader', letter)
        if not answer:
            answer = ask('far', letter)
    send(letter, answer)
