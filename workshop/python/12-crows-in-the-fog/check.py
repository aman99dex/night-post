import asyncio
import time

from checker import No, done, load, need, step


class NightClock(asyncio.SelectorEventLoop):
    """An event loop whose clock jumps to the next thing that will happen, instead of waiting for it."""

    def __init__(self):
        super().__init__()
        self.night = 0.0
        real = self._selector.select

        def select(timeout=None):
            if timeout is None:  # nothing is ready and nothing is planned
                events = real(1)
                need(events, 'every task waits for something that will never happen')
                return events
            self.night += max(0, timeout)
            return real(0)
        self._selector.select = select

    def time(self):
        return self.night


def no_sleep(seconds):
    raise No('time.sleep stops the whole program, with every crow in it. Use await')


time.sleep = no_sleep
task = load()


class Sky:
    """Sends crows. flights: how long each town takes, or the error it gives after one second."""

    def __init__(self, flights, usual=1.0):
        self.flights, self.usual = flights, usual
        self.left, self.air, self.most, self.back = [], set(), 0, []

    async def ask(self, town):
        flight = self.flights.get(town, self.usual)
        self.left.append(town)
        self.air.add(town)
        self.most = max(self.most, len(self.air))
        try:
            if isinstance(flight, Exception):
                await asyncio.sleep(1)
                raise flight
            await asyncio.sleep(flight)
            return f'{town} is here'
        finally:
            self.air.discard(town)
            self.back.append(town)


def night(work):
    """Run work() and return (its result, seconds that passed on the night clock)."""
    async def main():
        start = asyncio.get_running_loop().time()
        result = await work()
        return result, asyncio.get_running_loop().time() - start
    return asyncio.run(main(), loop_factory=NightClock)


def towns(n):
    return [f'town{i:02}' for i in range(n)]


def all_here(names):
    return {t: f'{t} is here' for t in names}


@step('two towns')
def _():
    got, _ = night(lambda: task.collect(['Hollin', 'Brae'], Sky({}).ask))
    need(got == all_here(['Hollin', 'Brae']), f'collect gave {got}')


@step('forty towns, five crows')
def _():
    sky = Sky({})
    got, seconds = night(lambda: task.collect(towns(40), sky.ask, patience=100))
    need(sky.most <= 5, f'{sky.most} crows were in the air at the same moment, but at_once is 5')
    need(got == all_here(towns(40)), 'some answers are missing or wrong')
    need(seconds < 8.5, f'40 flights of 1 second took {seconds:g} seconds. With 5 crows in the air all the time it is 8')
    sky = Sky({})
    _, seconds = night(lambda: task.collect(towns(12), sky.ask, at_once=3, patience=100))
    need(sky.most == 3, f'with at_once=3 there were {sky.most} crows in the air')


@step('a slow crow does not hold the others')
def _():
    sky = Sky({'town00': 2.9})
    _, seconds = night(lambda: task.collect(towns(9), sky.ask, at_once=2, patience=100))
    need(seconds < 6.5, f'one flight of 2.9 seconds and eight of 1 second, two at a time, took {seconds:g} seconds. '
         'About 6 is possible: when one crow is back, the next one can leave at once')


@step('a crow is lost in the fog')
def _():
    sky = Sky({'Brae': 10_000})
    got, seconds = night(lambda: task.collect(['Hollin', 'Brae', 'Fenn'], sky.ask))
    need(got == all_here(['Hollin', 'Fenn']) | {'Brae': None}, f'the crow to Brae never came back, and collect gave {got}')
    need(seconds < 3.5, f'patience is 3 seconds, but the round took {seconds:g}')
    need(not sky.air, 'the lost crow was not called back')


@step('waiting for a turn does not use up patience')
def _():
    sky = Sky({}, usual=2.0)
    got, _ = night(lambda: task.collect(towns(10), sky.ask, at_once=2))
    lost = [t for t, answer in got.items() if answer is None]
    need(not lost, f'every flight takes 2 seconds and patience is 3, but {len(lost)} of 10 towns got None. '
         'Their patience ran out before their crow had even left')


@step('a town that does not answer')
def _():
    sky = Sky({'Brae': ConnectionError('no answer from Brae')})
    got, _ = night(lambda: task.collect(['Hollin', 'Brae', 'Fenn'], sky.ask))
    need(got == all_here(['Hollin', 'Fenn']) | {'Brae': None}, f'Brae does not answer, and collect gave {got}')


def holds(error, kind):
    return isinstance(error, kind) or isinstance(error, BaseExceptionGroup) and error.subgroup(kind) is not None


@step('a mistake in the program stops the round')
def _():
    sky = Sky({'town01': TypeError('a mistake')}, usual=2.5)

    async def work():
        try:
            got = await task.collect(towns(20), sky.ask)
        except Exception as error:
            need(holds(error, TypeError), f'ask raised a TypeError, but collect raised {error!r}')
            need(not sky.air, f'collect raised its error while {len(sky.air)} crows were still in the air. Nobody waits for them any more')
            left = len(sky.left)
            await asyncio.sleep(30)
            need(len(sky.left) == left, f'after collect had failed, {len(sky.left) - left} more crows left')
            return
        need(False, f'ask raised a TypeError, which is a mistake in the program, but collect hid it and returned {str(got):.80}...')
    night(work)


@step('somebody cancels the round')
def _():
    sky = Sky({}, usual=2.5)

    async def work():
        round_ = asyncio.create_task(task.collect(towns(20), sky.ask))
        await asyncio.sleep(1)
        round_.cancel()
        try:
            await round_
        except asyncio.CancelledError:
            need(not sky.air, f'collect was cancelled, but {len(sky.air)} crows are still in the air')
            left = len(sky.left)
            await asyncio.sleep(30)
            need(len(sky.left) == left, 'collect was cancelled, but later more crows left')
            return
        need(False, 'collect was cancelled, but it swallowed the CancelledError and returned a result')
    night(work)


done()
