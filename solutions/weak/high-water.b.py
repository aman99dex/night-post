# All leaks together, but follows the newest field first.
while is_open():
    wait()
    flood = take()
    seen = set(flood.leaks)
    todo = [(f, 0) for f in flood.leaks]
    while todo:
        field, hour = todo.pop()
        if field.home:
            warn(field, hour)
        for other in around(field):
            if other not in seen:
                seen.add(other)
                todo.append((other, hour + 1))
