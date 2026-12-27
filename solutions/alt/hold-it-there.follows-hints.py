while is_open():
    row = next_row()
    moves = row.gain * STEP / row.farads
    strength = 0.45 / (moves * DELAY)
    volts = row.volts
    total = 0
    while row.left > 0:
        error = row.volts - volts
        total += error
        volts = step(strength * (error + 0.03 * total))
