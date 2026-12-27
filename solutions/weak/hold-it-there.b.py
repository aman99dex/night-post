# A memory of the error, and one strength for every row.
while is_open():
    row = next_row()
    volts = row.volts
    total = 0
    while row.left > 0:
        error = row.volts - volts
        total += error
        volts = step(3 * error + 0.06 * total)
