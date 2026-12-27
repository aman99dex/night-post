# Keeps the message inside the circle until it is whole: counts line ends, then reads up to the next one.
N = 64
box = [None] * N
w = 0
r = 0
ends = 0


def got():
    global w, ends
    c = letter()
    box[w % N] = c
    w += 1
    if c == '\n':
        ends += 1
    if w - r > 48:
        stop_line()


on_letter(got)
done = 0
while is_open():
    if ends == done:
        go_line() if w - r < 48 else None
        sleep()
        continue
    s = ''
    while box[r % N] != '\n':
        s += box[r % N]
        r += 1
    r += 1
    done += 1
    if w - r <= 24:
        go_line()
    show(s)
