# Half as brave, with a faster memory.
while is_open():
    row = next_row()
    k = row.farads / (row.gain * STEP) / 20
    volts, held = row.volts, 0
    while row.left > 0:
        error = row.volts - volts
        held += k * error * 0.015
        volts = step(k * error + held)
