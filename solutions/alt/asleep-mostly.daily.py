# Sends once a day. One record holds everything. Each reading is taken off the list as it goes out
def main():
    state = kept('state') or {'todo': {}, 'last': -1}
    now = clock() // EVERY
    watchdog(20)
    if now > state['last']:
        state['todo'][now] = measure()
        state['last'] = now
        keep('state', state)
    todo = state['todo']
    feed()
    if len(todo) > 1 or (todo and max(todo.values()) >= HIGH):
        connect()
        for k in sorted(todo):
            feed()
            send(k, todo.pop(k))
            keep('state', state)
    deep_sleep((clock() // EVERY + 1) * EVERY - clock())

main()
