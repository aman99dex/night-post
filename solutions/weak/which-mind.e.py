# The Reader for everything, the far mind when it sleeps, with a pause between knocks.
closed = 0
while is_open():
    wait()
    letter = take()
    answer = None
    if now() >= closed:
        answer = ask('reader', letter)
        if not answer:
            closed = now() + 4000
    if not answer:
        answer = ask('far', letter)
    send(letter, answer)
