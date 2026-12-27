# The strength fits the row, but nothing removes the sag.
while is_open():
    row = next_row()
    k = 0.1 * row.farads / (row.gain * STEP)
    volts = row.volts
    while row.left > 0:
        volts = step(k * (row.volts - volts))
