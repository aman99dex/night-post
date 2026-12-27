# Counts the lamp's own amps in the sag too, and asks which ohms give the middle light at both ends
def light(ohms, volts, inner, others, drop):
    """Amps in the lamp when the others on the rack take their share."""
    return (volts - others * inner - drop) / (ohms + inner)

while is_open():
    wait()
    lamp = take()
    rack = lamp.rack
    volts, amps = read(rack)
    v2, a2 = read(rack, 47)
    inner = (volts - v2) / (a2 - amps)
    empty = volts + amps * inner
    ohms = 1.0
    # walk up until too bright and too dim are equally far away
    while True:
        most = light(ohms, empty, inner, 0, lamp.drop)
        least = light(ohms, empty, inner, rack.limit, lamp.drop)
        if most / lamp.most <= lamp.least / least:
            break
        ohms *= 1.02
    hang(lamp, ohms, 1.5 * most * most * ohms)
