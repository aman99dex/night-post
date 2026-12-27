# Turns the dial through all sizes until the needle stands in the middle
inside = {}
def below(meter, sensor=None):
    box = 100
    volts = probe(meter, box, sensor)
    while volts > 2.5 and box < 9000000:
        box = box * 1.2
        volts = probe(meter, box, sensor)
    return box * volts / (5 - volts)
while is_open():
    wait()
    letter = take()
    name = letter.meter.name
    if name not in inside:
        inside[name] = below(letter.meter)
    both = below(letter.meter, letter.sensor)
    answer(letter, 1 / (1 / both - 1 / inside[name]))
