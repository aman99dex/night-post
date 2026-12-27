def change(coach, seats):
    # Take seats off the page, or put them back when seats is negative.
    while True:
        page = read(coach)
        if page.free < seats:
            return False
        if write_if(coach, page.free - seats, page.version):
            return True

def sell(customer):
    if not change(customer.coach, customer.seats):
        turn_away(customer)
    elif take_coins(customer):
        give_ticket(customer)
    else:
        change(customer.coach, -customer.seats)
        turn_away(customer)
