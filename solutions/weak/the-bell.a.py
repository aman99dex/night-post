# Three bad readings in a row.
row = 0
while is_open():
    now = reading()
    row = row + 1 if now.lost > now.sent * 0.03 else 0
    if row >= 3:
        ring()
