inside = {}     # meter name -> its own ohms

def below(meter, sensor=None):
    # ohms of everything that hangs under the box
    ohms = 10000
    for i in range(2):
        volts = max(probe(meter, ohms, sensor), 0.01)
        ohms = ohms * volts / (5 - volts)     # and the next box is about as big
    return ohms

while is_open():
    wait()
    letter = take()
    meter = letter.meter
    if meter.name not in inside:
        inside[meter.name] = below(meter)
    both = below(meter, letter.sensor)
    # the meter hangs beside the sensor. Take it out of the sum
    answer(letter, 1 / (1 / both - 1 / inside[meter.name]))
