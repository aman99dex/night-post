# a little patience, then everything back on the hooks and a pause of random length
import random

def move(job):
    todo = list(dict.fromkeys(job.rooms))
    held = []
    try:
        while len(held) < len(todo):
            for room in todo:
                if (yield take_key(room, random.randint(100, 900))):
                    held.append(room)
                else:
                    while held:
                        give_back(held.pop())
                    break
        yield carry(job)
    finally:
        for room in held:
            give_back(room)
