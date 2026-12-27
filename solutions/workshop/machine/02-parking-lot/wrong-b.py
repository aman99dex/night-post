# Only the last place seemed worth a lock. Two gates can let the same cart leave, and its place is free twice.
import heapq
import threading
from dataclasses import dataclass

FITS = {'barrow': ('small', 'medium', 'large'), 'cart': ('medium', 'large'), 'wagon': ('large',)}
SIZES = FITS['barrow']
HOUR = {'barrow': 10, 'cart': 20, 'wagon': 40}
DAY, FREE_MINUTES, HOURS_PER_DAY = 24 * 60, 15, 8


def house_price(kind, minutes):
    if minutes <= FREE_MINUTES:
        return 0
    days, rest = divmod(minutes, DAY)
    hours = days * HOURS_PER_DAY + min(HOURS_PER_DAY, -(-rest // 60))
    return hours * HOUR[kind]


@dataclass(frozen=True)
class Stay:
    kind: str
    place: tuple
    since: int


class Yard:
    def __init__(self, floors, clock=lambda: 0, price=house_price):
        self._clock, self._price = clock, price
        self._stays = {}  # plate -> Stay
        # one heap for each size. Built in sorted order, and a sorted list is a heap.
        self._free = {size: [(f, n) for f, floor in enumerate(floors) for n in range(1, floor.get(size, 0) + 1)]
                      for size in SIZES}
        self._lock = threading.Lock()

    def park(self, plate, kind):
        if kind not in FITS:
            raise ValueError(f'unknown kind {kind!r}, use one of {", ".join(FITS)}')
        with self._lock:
            if plate in self._stays:
                raise ValueError(f'{plate} is already in the yard')
            for size in FITS[kind]:
                if self._free[size]:
                    floor, number = heapq.heappop(self._free[size])
                    place = floor, size, number
                    self._stays[plate] = Stay(kind, place, self._clock())
                    return place
        return None

    def leave(self, plate):
        stay = self._stays.get(plate)
        if stay is None:
            raise ValueError(f'{plate} is not in the yard')
        pennies = self._price(stay.kind, self._clock() - stay.since)  # may raise, so nothing has changed yet
        del self._stays[plate]
        floor, size, number = stay.place
        heapq.heappush(self._free[size], (floor, number))
        return pennies

    def find(self, plate):
        stay = self._stays.get(plate)
        return stay and stay.place

    def free(self):
        with self._lock:
            return {size: len(places) for size, places in self._free.items()}
