# biggest coin first, but tries again without the biggest, without the two biggest, and so on
while is_open():
    wait()
    traveller = take()
    best = None
    for skip in range(5):
        left, cash = traveller.toll, []
        while left > 0:
            fits = drawer(traveller.gate, left)
            if len(fits) <= skip:
                break
            cash.append(fits[-1 - skip])
            left -= cash[-1]
        if left == 0 and (best is None or len(cash) < len(best)):
            best = cash
    if best is None:
        turn_back(traveller)
    else:
        pay(traveller, best)
