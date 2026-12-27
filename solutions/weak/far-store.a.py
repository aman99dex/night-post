last = {}
n = 0
while is_open():
    wait()
    letter = take()
    name = letter.to
    n += 1
    if name not in last:
        if len(last) == DESK:
            old = min(last, key=lambda k: last[k])
            del last[old]
            put_back(old)
        fetch(name)
    last[name] = n
    send(letter)
