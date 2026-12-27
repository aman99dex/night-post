# Counts the letters in the circle with one shared number that both sides change.
SIZE = 64
buf = [None] * SIZE
head = 0
tail = 0
used = 0
stopped = False

def take():
    global head, used, stopped
    buf[head] = letter()
    head = (head + 1) % SIZE
    used += 1
    if used > 44:
        stop_line()
        stopped = True

on_letter(take)
text = ''
while is_open():
    if used == 0:
        sleep()
        continue
    c = buf[tail]
    tail = (tail + 1) % SIZE
    used -= 1
    if stopped and used < 16:
        stopped = False
        go_line()
    if c == '\n':
        show(text[:40])
        text = ''
    elif len(text) < 40:
        text += c
