# Keeps a lock in a variable. Every clerk has their own copy of that variable.
busy = {}
def sell(customer):
    while busy.get(customer.coach):
        pass
    busy[customer.coach] = True
    page = read(customer.coach)
    if page.free < customer.seats:
        turn_away(customer)
    elif take_coins(customer):
        write(customer.coach, page.free - customer.seats)
        give_ticket(customer)
    else:
        turn_away(customer)
    busy[customer.coach] = False
