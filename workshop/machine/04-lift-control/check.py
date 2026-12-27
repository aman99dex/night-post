import random

from stages import fail, run, stage, watch


class House:
    """Keeps its own record of every person and checks each beat."""

    def __init__(self, floors, strict=True, **options):   # options: count and room, from stage 3 on
        count = options.get('count', 1)
        self.floors, self.count, self.room, self.strict = floors, count, options.get('room', 10 ** 9), strict
        self.lifts = watch('lifts', 'Lifts', floors, **options)
        self.at = [0] * count
        self.waiting, self.riding, self.goal, self.since = {}, {}, {}, {}   # riding: name -> lift
        self.stopped, self.beat, self.longest = set(), 0, 0
        self.log = []

    def ask(self, name, start, goal):
        self.lifts.raw.ask(name, start, goal)
        self.waiting[name], self.goal[name], self.since[name] = start, goal, self.beat
        self.say(f'{name} asks: from {start} to {goal}')

    def say(self, text):
        self.log.append(f'    beat {self.beat}: {text}')

    def wrong(self, text):
        fail(text, 'What happened (the last steps):', *self.log[-8:])

    def step(self):
        self.beat += 1
        told = self.lifts.raw.step()
        try:
            told = [(floor, list(out), list(into)) for floor, out, into in told]
        except (TypeError, ValueError):
            self.wrong(f'step() gave {told!r}. It should be a list with one (floor, out, in) for each lift.')
        if len(told) != self.count:
            self.wrong(f'step() gave {len(told)} entries for {self.count} lifts.')
        for i, (floor, out, into) in enumerate(told):
            self.one(i, floor, out, into)

    def one(self, i, floor, out, into):
        lift, old = f'Lift {i}' if self.count > 1 else 'The lift', self.at[i]
        if floor != old or out or into:
            self.say(f'{lift.lower()} is on {floor}' + (f', out: {", ".join(map(str, out))}' if out else '') + (f', in: {", ".join(map(str, into))}' if into else ''))
        if type(floor) is not int or not 0 <= floor < self.floors:
            self.wrong(f'{lift} is on floor {floor!r}. The floors are 0 to {self.floors - 1}.')
        if abs(floor - old) > 1:
            self.wrong(f'{lift} went from floor {old} to {floor} in one beat. One floor is the most.')
        if floor != old and (out or into):
            self.wrong(f'{lift} moved from {old} to {floor} and opened its door in the same beat.')
        if i in self.stopped and (floor != old or out or into):
            self.wrong(f'{lift} is stopped, but it did something.')
        riders = [name for name, where in self.riding.items() if where == i]
        if self.strict and floor != old:
            for name in riders:
                if (self.goal[name] > old) != (floor > old):
                    self.wrong(f'{lift} moved from {old} to {floor}, but {name} is inside and wants to go to {self.goal[name]}. That is the wrong way.')
        for name in out:
            if self.riding.get(name) != i:
                self.wrong(f'{name} got out of {lift.lower()}, but was not in it.')
            if self.goal[name] != floor:
                self.wrong(f'{name} got out on {floor}, but wants to go to {self.goal[name]}.')
            del self.riding[name]
            self.arrived(name)
        for name in into:
            if name not in self.waiting:
                self.wrong(f'{name} got into {lift.lower()}, but does not wait anywhere.')
            if self.waiting[name] != floor:
                self.wrong(f'{name} got in on floor {floor}, but waits on floor {self.waiting[name]}.')
            del self.waiting[name]
            self.riding[name] = i
        inside = sum(where == i for where in self.riding.values())
        if inside > self.room:
            self.wrong(f'{inside} people are in {lift.lower()}. It has room for {self.room}.')
        self.at[i] = floor

    def arrived(self, name):
        self.longest = max(self.longest, self.beat - self.since.pop(name))
        del self.goal[name]

    def patience(self, most):
        for name, since in self.since.items():
            if self.beat - since > most:
                where = f'waits on floor {self.waiting[name]}' if name in self.waiting else f'is still in lift {self.riding[name]}'
                self.wrong(f'{name} asked {self.beat - since} beats ago and {where}. At most {most} beats are allowed.')

    def finish(self, most, why):
        """Go on until everybody has arrived."""
        while self.since:
            if self.beat >= most:
                self.wrong(f'After {self.beat} beats {next(iter(self.since))} has not arrived ({len(self.since)} still on the way). {why}')
            self.step()
        return self.beat


def day(house, asks, beats, patience):
    """asks: beat -> list of (name, start, goal)"""
    for beat in range(beats):
        for one in asks.get(beat, []):
            house.ask(*one)
        house.step()
        house.patience(patience)
    while house.since:
        house.step()
        house.patience(patience)


@stage('one lift takes people along')
def one():
    house = House(12, strict=False)
    house.step()
    house.ask('Ada', 0, 3)
    house.finish(1 + 5, 'Open, three floors up, open: 5 beats after the first one are enough.')
    house.ask('Bo', 5, 1)
    house.finish(6 + 2 + 1 + 4 + 1, 'The lift stood on floor 3. Two up, open, four down, open: 8 beats are enough.')
    house.ask('Ada', 1, 2)   # she has arrived, so she may ask again
    house.finish(14 + 3, 'She stands in front of the door. Open, one up, open: 3 beats are enough.')

    house = House(12, strict=False)
    for i, (start, goal) in enumerate([(0, 9), (2, 5), (4, 8), (1, 6), (3, 7), (5, 9), (0, 4), (2, 10)]):
        house.ask('Ada Bo Cleo Dov Eve Fay Gus Hal'.split()[i], start, goal)
    house.finish(32, 'All 8 people want to go up. One ride with 10 floors and 11 open doors would be 21 beats, 32 are allowed. Does the lift take along who is on its way?')
    house = House(12, strict=False)
    for i in range(24):
        house.ask(f'p{i}', i % 12, (i * 5 + 7) % 12 if (i * 5 + 7) % 12 != i % 12 else (i + 6) % 12)
    house.finish(120, 'It should take about two rides, up and down.')

    lifts = watch('lifts', 'Lifts', 12)
    lifts.ask.refuses(ValueError, 'Ada', 3, 12, why='The floors are 0 to 11.')
    lifts.ask.refuses(ValueError, 'Ada', -1, 3, why='The floors are 0 to 11.')
    lifts.ask.refuses(ValueError, 'Ada', 3, 3, why='She is there already.')
    lifts.ask('Ada', 0, 3)
    lifts.ask.refuses(ValueError, 'Ada', 5, 1, why='She still waits.')
    lifts.step()
    lifts.ask.refuses(ValueError, 'Ada', 0, 4, why='She is in the lift.')


@stage('nobody goes the wrong way, nobody is forgotten')
def two():
    house = House(12)
    house.ask('Ada', 2, 9)
    house.ask('Bo', 4, 1)
    house.ask('Cleo', 6, 10)
    house.finish(60, 'It should take one ride up and one ride down.')

    house = House(12)
    asks = {beat: [(f'low{beat}', *[(0, 2), (2, 1), (1, 3), (3, 0)][beat // 3 % 4])] for beat in range(0, 400, 3)}
    asks[10] = asks.get(10, []) + [('Top', 11, 5)]
    day(house, asks, 400, 8 * 12)

    for seed in range(6):
        rnd, floors = random.Random(seed), 8 + 3 * seed
        asks = {}
        for i in range(120):
            asks.setdefault(rnd.randrange(500), []).append((f'p{i}', *rnd.sample(range(floors), 2)))
        day(House(floors), asks, 500, 8 * floors)


BUSY_THREE, BUSY_WAIT = 230, 180   # one lift with room for four needs about 460


def busy_hour():
    rnd, asks = random.Random(12), {}
    for i in range(120):
        start, goal = rnd.sample(range(12), 2)
        if i % 2:
            start, goal = 0, rnd.randint(1, 11)
        asks.setdefault(rnd.randrange(100), []).append((f'p{i}', start, goal))
    return asks


@stage('three lifts share the work')
def three():
    house = House(12, count=3, room=4)
    house.ask('Ada', 7, 2)
    for _ in range(4):
        house.step()
    if sorted(house.at) != [0, 0, 4]:
        house.wrong(f'One person asked 4 beats ago, and all lifts were free. One lift should be on floor 4 and two on floor 0, but they are on {house.at}.')
    house.finish(7 + 1 + 5 + 1, 'Seven up, open, five down, open: 14 beats are enough.')
    house = House(12, count=3, room=4)
    for i in range(12):
        house.ask(f'p{i}', 0, 11)
    house.finish(26, '12 people want to go from 0 to 11, and three lifts have room for 4 each. If all three go, 13 beats are enough, 26 are allowed.')
    house = House(12, count=3, room=4)
    day(house, busy_hour(), 100, BUSY_WAIT)
    if house.beat > BUSY_THREE:
        fail(f'In the busy hour your three lifts needed {house.beat} beats. {BUSY_THREE} are allowed. Do two lifts sometimes drive to the same person?')
    for seed in range(4):
        rnd, asks = random.Random(seed), {}
        for i in range(100):
            asks.setdefault(rnd.randrange(150), []).append((f'p{i}', *rnd.sample(range(16), 2)))
        day(House(16, count=2, room=3), asks, 150, 60 * 16)


def stop(house, lift):
    house.lifts.raw.stop(lift)
    house.say(f'lift {lift} is stopped on {house.at[lift]}')
    house.stopped.add(lift)
    for name in [name for name, where in house.riding.items() if where == lift]:
        del house.riding[name]
        if house.goal[name] == house.at[lift]:
            house.arrived(name)
        else:
            house.waiting[name] = house.at[lift]


def start(house, lift):
    house.lifts.raw.start(lift)
    house.say(f'lift {lift} is started')
    house.stopped.discard(lift)


@stage('a lift breaks, and nobody is lost')
def four():
    lifts = watch('lifts', 'Lifts', 12, count=3, room=4)
    lifts.stop.refuses(ValueError, 3, why='The lifts are 0, 1 and 2.')
    lifts.stop.refuses(ValueError, -1, why='The lifts are 0, 1 and 2.')
    lifts.start.refuses(ValueError, 1, why='It is running.')
    lifts.stop(1)
    lifts.stop.refuses(ValueError, 1, why='It is stopped already.')

    house = House(12, count=2, room=4)   # stopped with somebody inside
    house.ask('Ada', 0, 9)
    while 'Ada' not in house.riding:
        house.step()
    for _ in range(3):
        house.step()
    stop(house, house.riding['Ada'])
    house.finish(house.beat + 40, 'Her lift stopped between two goals. The other one should fetch her.')

    house = House(12, count=2, room=4)   # stopped on the way to somebody
    house.ask('Bo', 9, 2)
    house.step()
    house.step()
    stop(house, max((0, 1), key=lambda i: house.at[i]))
    house.finish(house.beat + 40, 'The lift that drove to him stopped. The other one should go.')

    house = House(12, count=2, room=4)   # everything stops for a while
    house.ask('Cleo', 3, 8)
    house.step()
    stop(house, 0)
    stop(house, 1)
    house.ask('Dov', 5, 0)
    for _ in range(10):
        house.step()
    start(house, 1)
    house.finish(house.beat + 60, 'Lift 1 works again.')

    for seed in range(8):
        rnd, asks = random.Random(seed), {}
        for i in range(70):
            asks.setdefault(rnd.randrange(200), []).append((f'p{i}', *rnd.sample(range(12), 2)))
        house = House(12, count=3, room=4)
        for beat in range(200):
            for one in asks.get(beat, []):
                house.ask(*one)
            if rnd.random() < .08:
                lift = rnd.randrange(3)
                (start if lift in house.stopped else stop)(house, lift)
            house.step()
        for lift in sorted(house.stopped):
            start(house, lift)
        house.finish(1500, 'Lifts stopped and started again during the day, and now all of them work.')


run()
