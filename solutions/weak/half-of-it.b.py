# Takes the meter out of the sum, but always uses the same box
BOX = 10000
inside = {}
def below(meter, sensor=None):
    volts = max(probe(meter, BOX, sensor), 0.01)
    return BOX * volts / (5 - volts)
while is_open():
    wait()
    letter = take()
    name = letter.meter.name
    if name not in inside:
        inside[name] = below(letter.meter)
    both = below(letter.meter, letter.sensor)
    left = 1 / both - 1 / inside[name]
    answer(letter, 1 / left if left > 0 else both)
