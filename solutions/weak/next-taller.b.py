# Only asks the crate right before.
row = []
while is_open():
    wait()
    crate = take()
    if row and row[-1].height < crate.height:
        other = row.pop()
        chalk(other, crate.id - other.id)
    row.append(crate)
