# Works out the amps that the lamps take from how fast the voltage moves, and replaces them.
while is_open():
    row = next_row()
    per = row.gain * STEP / row.farads      # volts per step for one volt of drive
    volts = row.volts
    sent = [0] * (DELAY + 1)
    lamps = 0                                # as volts of drive
    while row.left > 0:
        drive = min(10, max(0, lamps + 0.07 / per * (row.volts - volts)))
        sent.append(drive)
        new = step(drive)
        moved = (new - volts) / per
        lamps += 0.05 * (sent[-1 - DELAY] - moved - lamps)
        volts = new
