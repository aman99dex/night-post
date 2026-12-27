# walks to every hut only once, but still works everything out again and again
watch, below = {}, {}
for n in range(HUTS):
    h = hut(n)
    watch[n], below[n] = h.watch, h.below
def best(n):
    without = sum(best(b) for b in below[n])
    guarded = watch[n] + sum(best(c) for b in below[n] for c in below[b])
    return max(guarded, without)
while is_open():
    wait()
    note = take()
    watch[note.hut] = note.watch
    answer(note, best(0))
