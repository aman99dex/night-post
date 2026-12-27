# Does not trust the label: halves the push whenever the row swings through its voltage too often.
while is_open():
    row = next_row()
    k = 0.15 * row.farads / (row.gain * STEP)
    volts, total, side, since, n = row.volts, 0, 0, 0, 0
    while row.left > 0:
        error = row.volts - volts
        if abs(error) > 0.004 * row.volts:
            now = 1 if error > 0 else -1
            if now != side:
                if since < 40 and n > 2:
                    k *= 0.7
                    total /= 0.7
                    n = 0
                n += 1
                side, since = now, 0
        since += 1
        total += error * 0.02
        volts = step(k * (error + total))
