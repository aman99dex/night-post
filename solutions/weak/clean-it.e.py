# It forgets the past after a jump, but one single reading is enough to believe in one.
total = count = 0
while is_open():
    x = next_reading()
    if count and abs(x - total / count) > JUMP * 0.7:
        total = count = 0
    total += x
    count += 1
    say(total / count)
