# Everything at once: sold before anybody notices.
while is_open():
    m = next_minute()
    sell(m.left)
