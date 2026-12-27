SIZES = ['small', 'medium', 'large']


class Yard:
    def __init__(self, floors):
        self.floors = floors
        self.places = {}  # (floor, size, number) -> plate

    def park(self, plate, kind):
        smallest = {'barrow': 0, 'cart': 1, 'wagon': 2}[kind]
        for floor, sizes in enumerate(self.floors):
            for size in SIZES[smallest:]:
                for number in range(1, sizes.get(size, 0) + 1):
                    if (floor, size, number) not in self.places:
                        self.places[floor, size, number] = plate
                        return floor, size, number

    def leave(self, plate):
        for place, there in self.places.items():
            if there == plate:
                del self.places[place]
                return

    def find(self, plate):
        for place, there in self.places.items():
            if there == plate:
                return place

    def free(self):
        free = {size: sum(floor.get(size, 0) for floor in self.floors) for size in SIZES}
        for _, size, _ in self.places:
            free[size] -= 1
        return free
