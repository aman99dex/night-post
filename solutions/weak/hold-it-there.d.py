# Too low: open. Too high: shut.
while is_open():
    row = next_row()
    volts = row.volts
    while row.left > 0:
        volts = step(10 if volts < row.volts else 0)
