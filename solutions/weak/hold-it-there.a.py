# Sagging? Push ten times harder.
while is_open():
    row = next_row()
    volts = row.volts
    while row.left > 0:
        error = row.volts - volts
        volts = step(50 * error)
