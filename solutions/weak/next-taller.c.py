# Sorts the waiting crates by height each time.
row = []
while is_open():
    wait()
    crate = take()
    row.sort(key=lambda c: -c.height)
    while row and row[-1].height < crate.height:
        other = row.pop()
        chalk(other, crate.id - other.id)
    row.append(crate)
