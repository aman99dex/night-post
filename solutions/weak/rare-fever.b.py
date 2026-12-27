# Never leave anybody alone.
while is_open():
    wait()
    letter = take()
    visit(letter)
