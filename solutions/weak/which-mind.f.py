# Little first, always, even for the kinds it never gets right.
closed_until = 0
while is_open():
    wait()
    letter = take()
    answer = ask('little', letter)
    if not check(letter, answer):
        answer = None
        if now() >= closed_until:
            answer = ask('reader', letter)
            if not answer:
                closed_until = now() + 4000
        if not answer:
            answer = ask('far', letter)
    send(letter, answer)
