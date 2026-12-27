# A fixed list used as a circle. The function owns head, the main program owns tail.
SIZE = 64
buf = [None] * SIZE
head = 0
tail = 0
stopped = False


def take():
    global head, stopped
    buf[head] = letter()
    head = (head + 1) % SIZE
    if (head - tail) % SIZE > 44:   # ten more are still on their way
        stop_line()
        stopped = True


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
        show(text)
        text = ''
    else:
        text += c
