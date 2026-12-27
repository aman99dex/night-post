# Never look at the dial: say what the station said last time.
last = {}
while is_open():
    wait()
    letter = take()
    last[letter.station] = report(letter, last.get(letter.station, 20))
