# The right idea, tuned to the edge with the numbers on the label.
while is_open():
    row = next_row()
    k = 0.28 * row.farads / (row.gain * STEP)
    volts = row.volts
    total = 0
    while row.left > 0:
        error = row.volts - volts
        total += error
        volts = step(k * (error + 0.02 * total))
