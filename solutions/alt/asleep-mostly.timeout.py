# No dog. A timer throws an error into whatever hangs, and deep sleep switches everything off
def too_long():
    raise TimeoutError('hangs')

every(40, too_long)
todo = kept('todo') or []
last = kept('last')
now = clock() // EVERY
try:
    if last is None or now > last:
        level = measure()
        todo.append([now, level])
        keep('todo', todo)
        keep('last', now)
    if len(todo) >= 5 or [x for x in todo if x[1] >= HIGH]:
        connect()
        for k, level in todo:
            send(k, level)
        keep('todo', [])
    deep_sleep((now + 1) * EVERY - clock())
except TimeoutError:
    deep_sleep(1)
