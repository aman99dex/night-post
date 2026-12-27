from dataclasses import dataclass, field


@dataclass(order=True, unsafe_hash=True, slots=True)
class Stamp:
    day: int
    town: str


@dataclass(slots=True)
class Slip:
    to: str
    grams: int
    stamp: Stamp
    notes: list[str] = field(default_factory=list)

    def __post_init__(self):
        if self.grams <= 0:
            raise ValueError('no weight')
