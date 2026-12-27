# textbook: set and a moving start
row = []
window = set()
start = 0
while is_open():
    wait()
    crate = take()
    while crate.label in window:
        window.remove(row[start])
        start += 1
    window.add(crate.label)
    row.append(crate.label)
    stamp(crate, len(row) - start)
