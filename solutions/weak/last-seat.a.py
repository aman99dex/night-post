# Writes at once after reading. The gap is small, but it is still a gap.
def sell(customer):
    page = read(customer.coach)
    if page.free < customer.seats:
        turn_away(customer)
        return
    write(customer.coach, page.free - customer.seats)
    if take_coins(customer):
        give_ticket(customer)
    else:
        page = read(customer.coach)
        write(customer.coach, page.free + customer.seats)
        turn_away(customer)
