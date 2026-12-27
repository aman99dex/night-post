# Uses the safe write, but gives up when it says no.
def sell(customer):
    page = read(customer.coach)
    if page.free >= customer.seats and write_if(customer.coach, page.free - customer.seats, page.version):
        if take_coins(customer):
            give_ticket(customer)
            return
        page = read(customer.coach)
        while not write_if(customer.coach, page.free + customer.seats, page.version):
            page = read(customer.coach)
    turn_away(customer)
