# Sends the crews out in the order of the list and hopes.
todo = list(range(BRIDGES))[::-1]
while is_open():
    while todo and crews() > 0:
        build(todo.pop())
    next_done()
