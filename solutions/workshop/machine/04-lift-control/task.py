from dataclasses import dataclass, field


@dataclass(eq=False)
class Lift:
    """One cabin: where it is, which way it goes, who is inside."""
    room: float
    floor: int = 0
    way: int = 0                                  # 1 up, -1 down, 0 no plan
    riders: dict = field(default_factory=dict)    # name -> goal
    running: bool = True

    def cost(self, start, goal):
        """Roughly how many beats until this lift can take somebody from start towards goal."""
        gap = start - self.floor
        if not self.riders or gap * self.way > 0 or (gap == 0 and direction(start, goal) == self.way):
            far = abs(gap)
        else:                                     # it has to finish its ride first
            end = max(self.riders.values(), key=lambda goal: goal * self.way)
            far = abs(end - self.floor) + abs(end - start)
        return far + 2 * len(self.riders) + (10 if len(self.riders) >= self.room else 0)


def direction(start, goal):
    return 1 if goal > start else -1


class Lifts:
    def __init__(self, floors, count=1, room=float('inf')):
        self._floors = floors
        self._lifts = [Lift(room) for _ in range(count)]
        self._waiting = {}  # name -> (start, goal), the oldest first

    def ask(self, name, start, goal):
        if not (0 <= start < self._floors and 0 <= goal < self._floors) or start == goal:
            raise ValueError(f'nobody can go from {start} to {goal} in a house with {self._floors} floors')
        if name in self._waiting or any(name in lift.riders for lift in self._lifts):
            raise ValueError(f'{name} is still on the way')
        self._waiting[name] = start, goal

    def step(self):
        plan = self._plan()
        return [self._beat(lift, plan[lift]) if lift.running else (lift.floor, [], []) for lift in self._lifts]

    # ---- which lift takes whom ----

    def _plan(self):
        """Everybody who waits goes to one lift. Made new in every beat, so it is never out of date."""
        plan = {lift: [] for lift in self._lifts}
        running = [lift for lift in self._lifts if lift.running]
        if running:
            for start, goal in self._waiting.values():
                best = min(running, key=lambda lift: lift.cost(start, goal) + 2 * len(plan[lift]))
                plan[best].append((start, goal))
        return plan

    # ---- what one lift does next: go on while there is something ahead, then turn ----

    def _beat(self, lift, calls):
        out = [name for name, goal in lift.riders.items() if goal == lift.floor]
        for name in out:
            del lift.riders[name]
        lift.way = self._way(lift, calls)
        into = [name for name, (start, goal) in self._waiting.items()
                if start == lift.floor and direction(start, goal) == lift.way][:self._free(lift)]
        for name in into:
            lift.riders[name] = self._waiting.pop(name)[1]
        if not out and not into:
            lift.floor += lift.way
        return lift.floor, out, into

    def _free(self, lift):
        return int(min(lift.room - len(lift.riders), len(self._waiting)))

    @staticmethod
    def _way(lift, calls):
        if lift.riders:
            return direction(lift.floor, next(iter(lift.riders.values())))
        # An empty lift goes towards a call. For a call on this floor, the way of that person counts.
        ways = [direction(lift.floor, goal if start == lift.floor else start) for start, goal in calls]
        return lift.way if lift.way in ways else ways[0] if ways else 0

    # ---- lifts that break ----

    def stop(self, number):
        lift = self._lift(number, running=True)
        lift.running, lift.way = False, 0
        for name, goal in lift.riders.items():
            if goal != lift.floor:
                self._waiting[name] = lift.floor, goal
        lift.riders.clear()

    def start(self, number):
        self._lift(number, running=False).running = True

    def _lift(self, number, running):
        if number not in range(len(self._lifts)):
            raise ValueError(f'there is no lift {number}')
        if self._lifts[number].running != running:
            raise ValueError(f'lift {number} is {"stopped" if running else "running"} already')
        return self._lifts[number]
