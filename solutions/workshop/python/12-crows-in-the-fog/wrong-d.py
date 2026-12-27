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

    for i in range(0, len(towns), at_once):
        async with asyncio.TaskGroup() as group:
            for town in towns[i:i + at_once]:
                group.create_task(one(town))
    return answers
