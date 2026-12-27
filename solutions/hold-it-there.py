while is_open():
    row = next_row()
    # one volt of error for one step should move the row by about a tenth of a volt
    strength = 0.4 / DELAY * row.farads / (row.gain * STEP)
    volts = row.volts
    total = 0
    while row.left > 0:
        error = row.volts - volts
        total += error
        volts = step(strength * (error + 0.02 * total))
