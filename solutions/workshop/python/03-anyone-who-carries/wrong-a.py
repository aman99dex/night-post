from collections.abc import Iterable, Sequence
from abc import ABC, abstractmethod


class Carrier(ABC):
    room: int

    @abstractmethod
    def carry(self, letter: str) -> bool: ...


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


def send(letters: Iterable[str], carriers: Sequence[Carrier]) -> list[str]:
    left: list[str] = []
    for letter in letters:
        for carrier in carriers:
            if carrier.room > 0 and carrier.carry(letter):
                break
        else:
            left.append(letter)
    return left


class Shelf[T]:
    def __init__(self) -> None:
        self.items: list[T] = []

    def put(self, item: T) -> None:
        self.items.append(item)

    def take(self) -> T | None:
        return self.items.pop() if self.items else None
