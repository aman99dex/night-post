import asyncio
import time


async def collect(towns, ask, at_once=5, patience=3.0):
    answers = {}
    jobs = {town: asyncio.create_task(ask(town)) for town in towns}
    while any(not job.done() for job in jobs.values()):
        time.sleep(0.01)
    for town, job in jobs.items():
        answers[town] = None if job.exception() else job.result()
    return answers
