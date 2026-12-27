# Treats a crate of the same height as taller.
row = []
while is_open():
    wait()
    crate = take()
    while row and row[-1].height <= crate.height:
        other = row.pop()
        chalk(other, crate.id - other.id)
    row.append(crate)
