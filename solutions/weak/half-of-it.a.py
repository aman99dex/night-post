# A good box each time, but it trusts the meter
while is_open():
    wait()
    letter = take()
    ohms = 10000
    for i in range(2):
        volts = max(probe(letter.meter, ohms, letter.sensor), 0.01)
        ohms = ohms * volts / (5 - volts)
    answer(letter, ohms)
