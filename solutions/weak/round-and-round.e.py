# Lets the ships speak only while the board stands still. Nothing is lost, and the night is too short.
SIZE = 64
buf = [None] * SIZE
head = 0
tail = 0


def take():
    global head
    buf[head] = letter()
    head = (head + 1) % SIZE


on_letter(take)
text = ''
while is_open():
    if head == tail:
        sleep()
        continue
    c = buf[tail]
    tail = (tail + 1) % SIZE
    if c == '\n':
        stop_line()
        show(text)
        go_line()
        text = ''
    else:
        text += c
