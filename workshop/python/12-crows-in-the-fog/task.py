import asyncio


async def collect(towns, ask, at_once=5, patience=3.0):
    answers = {}
    for town in towns:
        try:
            answers[town] = await ask(town)
        except ConnectionError:
            answers[town] = None
    return answers
