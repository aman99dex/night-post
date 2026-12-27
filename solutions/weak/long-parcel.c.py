CRATE = 20
while is_open():
    wait()
    parcel = take()
    marks = [mark(parcel, i) for i in range(parcel.blocks)]
    whole = False
    while not whole:
        at = 0
        while at < parcel.blocks:
            try:
                send(parcel, list(range(at, min(at + CRATE, parcel.blocks))))
                at += CRATE
            except ConnectionError:
                pass
        try:
            finish(parcel, marks)
            whole = True
        except ValueError:
            pass            # something was damaged: send it all again
