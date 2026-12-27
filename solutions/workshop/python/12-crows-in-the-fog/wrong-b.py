import asyncio


async def collect(towns, ask, at_once=5, patience=3.0):
    answers = {}
    turn = asyncio.Semaphore(at_once)

    async def one(town):
        try:
            async with turn, asyncio.timeout(patience):  # first the turn, then the clock starts
                answers[town] = await ask(town)
        except (ConnectionError, TimeoutError):
            answers[town] = None

    await asyncio.gather(*(one(town) for town in towns))
    return answers
