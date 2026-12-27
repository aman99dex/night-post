# See the whole reel first, then five numbers for each quickest turn, each the average of the frames around it.
def st(a, b):
    return (b - a + 180) % 360 - 180
while is_open():
    r = next_reel()
    pos = [look(r)]
    while r.left > 0:
        pos.append(pos[-1] + st(pos[-1], look(r)))
    for f in range(0, len(pos), max(4, r.quickest // 5)):
        w = pos[max(0, f - 6):f + 7]
        send(r, f, sum(w) / len(w))
