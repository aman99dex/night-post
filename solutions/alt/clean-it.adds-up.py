# The right idea in its plainest form: one list, added up again for every reading.
last = []
while is_open():
    last.append(next_reading())
    if len(last) > HUM and abs(sum(last[-HUM:]) / HUM - sum(last) / len(last)) > JUMP * 0.4:
        last = last[-1:]
    say(sum(last) / len(last))
