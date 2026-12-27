# Clean, correct, and it looks at every place for every cart.
import threading

SIZES = ['small', 'medium', 'large']
FITS = {'barrow': SIZES, 'cart': SIZES[1:], 'wagon': SIZES[2:]}
HOUR = {'barrow': 10, 'cart': 20, 'wagon': 40}


def house_price(kind, minutes):
    if minutes <= 15:
        return 0
    days, rest = divmod(minutes, 1440)
    return (days * 8 + min(8, (rest + 59) // 60)) * HOUR[kind]


class Place:
    def __init__(self, floor, size, number):
        self.name, self.size, self.plate = (floor, size, number), size, None


class Yard:
    def __init__(self, floors, clock=lambda: 0, price=house_price):
        self.places = [Place(f, size, n) for size in SIZES for f, floor in enumerate(floors) for n in range(1, floor.get(size, 0) + 1)]
        self.here, self.clock, self.price, self.lock = {}, clock, price, threading.Lock()

    def park(self, plate, kind):
        if kind not in FITS:
            raise ValueError(kind)
        with self.lock:
            if plate in self.here:
                raise ValueError(plate)
            for place in self.places:
                if place.plate is None and place.size in FITS[kind]:
                    place.plate = plate
                    self.here[plate] = place, kind, self.clock()
                    return place.name

    def leave(self, plate):
        with self.lock:
            if plate not in self.here:
                raise ValueError(plate)
            place, kind, since = self.here[plate]
            pennies = self.price(kind, self.clock() - since)
            del self.here[plate]
            place.plate = None
            return pennies

    def find(self, plate):
        return self.here[plate][0].name if plate in self.here else None

    def free(self):
        return {size: sum(p.plate is None and p.size == size for p in self.places) for size in SIZES}
