crate = 16          # how many blocks to risk at once. Learns from the line

while is_open():
    wait()
    parcel = take()
    marks = [mark(parcel, i) for i in range(parcel.blocks)]
    where = {m: i for i, m in enumerate(marks)}
    tried = False
    while True:
        need = missing(marks) if tried else marks
        tried = True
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
