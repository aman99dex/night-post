# Each hut keeps two answers for everything below it: with a guard here, and without.
# A note changes one hut, so only the huts above it need new answers.
watch, below, above = {}, {}, {0: None}
order = [0]
for n in order:
    h = hut(n)
    watch[n], below[n] = h.watch, h.below
    for b in h.below:
        above[b] = n
        order.append(b)
pair = {}
def settle(n):
    guarded, without = watch[n], 0
    for b in below[n]:
        g, w = pair[b]
        guarded += w
        without += max(g, w)
    pair[n] = (guarded, without)
while order:
    settle(order.pop())
while is_open():
    wait()
    note = take()
    watch[note.hut] = note.watch
    n = note.hut
    while n is not None:
        settle(n)
        n = above[n]
    answer(note, max(pair[0]))
