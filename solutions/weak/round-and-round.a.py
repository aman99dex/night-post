# A good circle, but nobody tells the ships to stop. When it is full, new letters are thrown away.
SIZE = 64
buf = [None] * SIZE
head = 0
tail = 0

def take():
    global head
    c = letter()
    after = (head + 1) % SIZE
    if after != tail:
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
    if c == '\n':
        show(text[:40])
        text = ''
    elif len(text) < 40:
        text += c
