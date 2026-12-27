# The little mind is quick and cheap. Ask it everything.
while is_open():
    wait()
    letter = take()
    send(letter, ask('little', letter))
