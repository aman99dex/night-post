# Measures the first meter and believes that all meters are the same
def below(meter, sensor=None):
    ohms = 10000
    for i in range(2):
        volts = max(probe(meter, ohms, sensor), 0.01)
        ohms = ohms * volts / (5 - volts)
    return ohms
inside = None
while is_open():
    wait()
    letter = take()
    if inside is None:
        inside = below(letter.meter)
    left = 1 / below(letter.meter, letter.sensor) - 1 / inside
    answer(letter, 1 / left if left > 0 else 1000000)
