# Goes once through everyone waiting and keeps the ones who still wait.
row = []
while is_open():
    wait()
    crate = take()
    still = []
    for other in row:
        if other.height < crate.height:
            chalk(other, crate.id - other.id)
        else:
            still.append(other)
    still.append(crate)
    row = still
