from dataclasses import dataclass, field


@dataclass(frozen=True, order=True, slots=True)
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
            raise ValueError(f'a slip needs a weight above 0, not {self.grams}')
