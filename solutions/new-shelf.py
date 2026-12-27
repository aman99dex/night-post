while is_open():
    wait()
    letter = take()
    best = max(offices(), key=lambda o: stamp(o + letter.to))
    send(letter, best)
