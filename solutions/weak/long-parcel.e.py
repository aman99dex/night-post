crate = 16          # how many blocks to risk at once. Learns from the line

while is_open():
    wait()
    parcel = take()
    marks = [mark(parcel, i) for i in range(parcel.blocks)]
    where = {m: i for i, m in enumerate(marks)}
    while True:
        need = [m for m in marks if missing([m])]          # the far office remembers, we do not have to
        if not need:
            break
        at = 0
        while at < len(need):
            try:
                send(parcel, [where[m] for m in need[at:at + crate]])
                at += crate
                crate += 8
            except ConnectionError:
                crate = max(4, crate // 2)
    finish(parcel, marks)
