# Looks a second time just before writing.
def sell(customer):
    page = read(customer.coach)
    if page.free < customer.seats:
        turn_away(customer)
    elif not take_coins(customer):
        turn_away(customer)
    else:
        again = read(customer.coach)
        while again.free != page.free:
            page = again
            again = read(customer.coach)
        write(customer.coach, max(0, again.free - customer.seats))
        give_ticket(customer)
