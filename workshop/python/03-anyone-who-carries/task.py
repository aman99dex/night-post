from typing import Any


class Cart:
    def __init__(self) -> None:
        self.room = 3
        self.load: list[str] = []

    def carry(self, letter: str) -> bool:
        self.room -= 1
        self.load.append(letter)
        return True


class Boat:
    def __init__(self) -> None:
        self.room = 10
        self.load: list[str] = []

    def carry(self, letter: str) -> bool:
        if 'fragile' in letter:
            return False
        self.room -= 1
        self.load.append(letter)
        return True


def send(letters, carriers):
    left = []
    for letter in letters:
        for carrier in carriers:
            if not isinstance(carrier, (Cart, Boat)):
                raise TypeError(f'{type(carrier).__name__} is not a carrier')
            if carrier.room > 0 and carrier.carry(letter):
                break
        else:
            left.append(letter)
    return left


class Shelf:
    def __init__(self) -> None:
        self.items: list[Any] = []

    def put(self, item: Any) -> None:
        self.items.append(item)

    def take(self) -> Any:
        return self.items.pop() if self.items else None
