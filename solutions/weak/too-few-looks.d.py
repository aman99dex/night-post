# Sends everything it sees until the wire says no.
while is_open():
    reel = next_reel()
    while reel.left > 0:
        send(reel, reel.frame, look(reel))
        skip(reel, 5)
