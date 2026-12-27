# The safe write, but only after the coins. By then the seats may be gone.
def change(coach, d):
    while True:
        p = read(coach)
        if p.free + d < 0:
            return False
        if write_if(coach, p.free + d, p.version):
            return True
def sell(c):
    if read(c.coach).free < c.seats:
        turn_away(c)
    elif not take_coins(c):
        turn_away(c)
    elif change(c.coach, -c.seats):
        give_ticket(c)
    else:
        turn_away(c)
