# Takes the seats safely, but puts them back with a plain write.
def sell(c):
    while True:
        p = read(c.coach)
        if p.free < c.seats:
            turn_away(c)
            return
        if write_if(c.coach, p.free - c.seats, p.version):
            break
    if take_coins(c):
        give_ticket(c)
    else:
        write(c.coach, read(c.coach).free + c.seats)
        turn_away(c)
