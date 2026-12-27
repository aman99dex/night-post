# Lets anyone in while there is room.
while is_open():
    knock = next_knock()
    if inside() < ROOM - 2:
        let_in(knock)
    else:
        turn_away(knock)
