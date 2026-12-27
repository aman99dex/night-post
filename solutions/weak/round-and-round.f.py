# A circle of whole messages instead of letters, and nobody asks the ships to stop. That needs far more memory.
msgs = [None] * 60
head = 0
tail = 0
buf = ''
def got():
    global head, buf
    c = letter()
    if c == '\n':
        msgs[head % 60] = buf
        head += 1
        buf = ''
    else:
        buf += c
on_letter(got)
while is_open():
    if head == tail:
        sleep()
        continue
    show(msgs[tail % 60])
    tail += 1
