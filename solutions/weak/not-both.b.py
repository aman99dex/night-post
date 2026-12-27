# best hut first, as long as no neighbour has a guard
watch, near = {}, {n: [] for n in range(HUTS)}
for n in range(HUTS):
    h = hut(n)
    watch[n] = h.watch
    for b in h.below:
        near[n].append(b)
        near[b].append(n)
while is_open():
    wait()
    note = take()
    watch[note.hut] = note.watch
    guards, total = set(), 0
    for n in sorted(watch, key=lambda n: -watch[n]):
        if not any(m in guards for m in near[n]):
            guards.add(n)
            total += watch[n]
    answer(note, total)
