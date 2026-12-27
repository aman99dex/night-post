# One object for each button, waits 20 ms, with an Enum for the state.
from enum import Enum


class S(Enum):
    UP = 1
    DOWN = 2
    HELD = 3


class Button:
    def __init__(self, n):
        self.n = n
        self.raw = False
        self.changed = 0.0
        self.state = S.UP
        self.pressed_at = 0.0

    def poll(self, now):
        level = read(self.n)
        if level != self.raw:
            self.raw = level
            self.changed = now
            return
        quiet = now - self.changed > 20
        match self.state:
            case S.UP:
                if quiet and level:
                    self.state = S.DOWN
                    self.pressed_at = self.changed
            case S.DOWN:
                if quiet and not level:
                    self.state = S.UP
                    click(self.n)
                elif now - self.pressed_at >= 1010:
                    self.state = S.HELD
                    stop(self.n)
            case S.HELD:
                if quiet and not level:
                    self.state = S.UP


buttons = [Button(i) for i in range(BUTTONS)]
while is_open():
    for b in buttons:
        b.poll(clock())
