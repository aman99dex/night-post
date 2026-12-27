# The average height. Easy to keep, and the few tents under the summit pull it up.
total = count = 0
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        total += tent
        count += 1
    answer(group, round(total / count))
