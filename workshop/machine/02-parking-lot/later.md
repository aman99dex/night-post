# The later stages

## Stage 2: It costs money
- `Yard(floors, clock=clock)`. `clock()` gives the current minute as a whole number.
- `leave(plate)` returns the price in pennies, a whole number.
- The first 15 minutes are free: a stay of up to 15 minutes costs 0. Longer stays pay for every hour that has begun, counted from the arrival. 60 minutes are 1 hour, 61 minutes are 2.
- An hour costs 10 for a barrow, 20 for a cart, 40 for a wagon. The kind decides, not the place.
- Nobody pays for more than 8 hours in 24 hours. A stay longer than 24 hours is counted in blocks of 24 hours from the arrival, each with this limit.

## Stage 3: A yard for the whole region
Bram has sold it to the capital. They have 60,000 places and their own ideas about money.
- `Yard(floors, clock=clock, price=price)`. `price(kind, minutes)` gives the pennies for a stay and replaces the rules of stage 2, the free minutes too.
- If `price` raises an error, `leave` passes it on, and the cart still stands in its place.
- `park` and `leave` must stay quick in a yard with 60,000 places that is nearly full.

## Stage 4: Eight gates
Every gate has its own clerk, and every clerk is a thread. All of them use the same yard.
- One place is never given to two carts, and one plate never gets two places.
- When two gates let the same plate leave at the same moment, one gets the price and the other a `ValueError`.
