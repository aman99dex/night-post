from math import ceil
# More copies whenever a desk is busy.
copies = {desk.name: 2 for desk in DESKS}
for desk in DESKS:
    order(desk, 3, 2)
while is_open():
    next_ten_minutes()
    for desk in DESKS:
        if desk.load > 0.7:
            copies[desk.name] = min(20, copies[desk.name] + 1)
        elif desk.load < 0.3:
            copies[desk.name] = max(2, copies[desk.name] - 1)
        order(desk, 3, copies[desk.name])
