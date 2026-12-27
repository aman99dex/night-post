# A saga: a list of steps, each with a way back, and a state that is written together with the next message.
from dataclasses import dataclass

@dataclass
class Saga:
    step: int = 0
    status: str = 'running'

def load(order):
    row = page(order)
    return Saga(*row) if row else None

def save(order, saga, outbox):
    write(order, (saga.step, saga.status), outbox)

def steps_of(order):
    return sorted(order.needs, key=lambda o: 0 if UNDOES[o] else 1)

def handle(letter):
    order = letter.order
    steps = steps_of(order)
    saga = load(order)
    if letter.says == 'order':
        if saga is None:
            save(order, Saga(), [('ask', steps[0])])
        return
    if saga.status != 'running' or steps[saga.step] != letter.office:
        return
    if letter.says == 'yes':
        saga.step += 1
        if saga.step == len(steps):
            saga.status = 'done'
            save(order, saga, [('tell', 'done')])
        else:
            save(order, saga, [('ask', steps[saga.step])])
    else:
        saga.status = 'compensated'
        save(order, saga, [('undo', o) for o in reversed(steps[:saga.step])] + [('tell', 'sorry')])

while is_open():
    letter = next_letter()
    handle(letter)
    finish(letter)
