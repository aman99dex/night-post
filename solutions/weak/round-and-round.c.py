# Says stop only when the circle is full, and forgets the letters that are still on their way.
SIZE = 64
buf = [None] * SIZE
head = 0
tail = 0
stopped = False

def take():
    global head, stopped
    c = letter()
    after = (head + 1) % SIZE
    if after == tail:
        stop_line()
        stopped = True
        return
    buf[head] = c
    head = after

on_letter(take)
text = ''
while is_open():
    if head == tail:
        sleep()
        continue
    c = buf[tail]
    tail = (tail + 1) % SIZE
    if stopped and (head - tail) % SIZE < 16:
        stopped = False
        go_line()
    if c == '\n':
        show(text[:40])
        text = ''
    elif len(text) < 40:
        text += c
